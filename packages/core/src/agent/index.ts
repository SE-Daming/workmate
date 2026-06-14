// Agent module - Claude API integration with OpenAI-compatible support
// Reference: OpenClaw's implementation
// Supports function calling / tool use

import Anthropic from "@anthropic-ai/sdk";
import type { MessageParam } from "@anthropic-ai/sdk/resources/messages";
import OpenAI from "openai";
import type { ToolDefinition } from "../tools/types";
import { executeTool, toolsToApiSchemas } from "../tools/executor";
import type { ToolCallContext, ToolResultBlock } from "../tools/types";

// ============================================================================
// Types
// ============================================================================

export type ApiType = "anthropic-messages" | "openai-completions";

export interface MessageContent {
  type: "text" | "image";
  text?: string;
  source?: {
    type: "base64";
    media_type: "image/jpeg" | "image/png" | "image/gif" | "image/webp";
    data: string;
  };
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string | MessageContent[];
  timestamp: number;
  toolCalls?: ToolCallInfo[];  // Tool calls made in this message
  toolResults?: ToolResultInfo[];  // Tool results in this message
}

export interface ToolCallInfo {
  id: string;
  name: string;
  input: Record<string, unknown>;
}

export interface ToolResultInfo {
  toolUseId: string;
  content: string;
  isError?: boolean;
}

export interface StreamEvent {
  type: "content_block_start" | "content_block_delta" | "content_block_stop" | "message_start" | "message_delta" | "message_stop" | "tool_use" | "tool_result";
  content?: string;
  message?: ChatMessage;
  toolCall?: ToolCallInfo;
  toolResult?: ToolResultInfo;
  usage?: {
    inputTokens: number;
    outputTokens: number;
  };
}

export interface AgentConfig {
  model: string;
  systemPrompt?: string;
  maxTokens?: number;
  temperature?: number;
  tools?: ToolDefinition[];  // Available tools
}

export interface ClientConfig {
  apiKey: string;
  baseUrl?: string;
  defaultModel?: string;
  maxRetries?: number;
  timeout?: number;
  api?: ApiType;  // API type to use
  tools?: ToolDefinition[];  // Available tools
  toolCallContext?: Partial<ToolCallContext>;  // Context for tool execution
}

// ============================================================================
// Base Client Interface
// ============================================================================

export interface BaseClient {
  getHistory(): ChatMessage[];
  clearHistory(): void;
  addToHistory(message: ChatMessage): void;
  sendMessage(
    content: string | MessageContent[],
    config?: Partial<AgentConfig>,
    onEvent?: (event: StreamEvent) => void
  ): AsyncGenerator<string, ChatMessage, unknown>;
}

// ============================================================================
// Anthropic Client (Claude) - with Tool Support
// ============================================================================

export class AnthropicClient implements BaseClient {
  private client: Anthropic;
  private defaultModel: string;
  private conversationHistory: ChatMessage[] = [];
  private tools?: ToolDefinition[];
  private toolCallContext?: Partial<ToolCallContext>;

  constructor(config: ClientConfig) {
    if (!config.apiKey) {
      throw new Error("API key is required");
    }

    console.log("[AnthropicClient] Initializing with:", {
      baseUrl: config.baseUrl || "https://api.anthropic.com",
      defaultModel: config.defaultModel || "claude-sonnet-4-20250514",
      apiKeyPrefix: config.apiKey.substring(0, 10) + "...",
      hasTools: !!config.tools?.length,
    });

    this.client = new Anthropic({
      apiKey: config.apiKey,
      baseURL: config.baseUrl || undefined,
      maxRetries: config.maxRetries ?? 3,
      timeout: config.timeout ?? 120000,
    });
    this.defaultModel = config.defaultModel ?? "claude-sonnet-4-20250514";
    this.tools = config.tools;
    this.toolCallContext = config.toolCallContext;
  }

  getHistory(): ChatMessage[] {
    return [...this.conversationHistory];
  }

  clearHistory(): void {
    this.conversationHistory = [];
  }

  addToHistory(message: ChatMessage): void {
    this.conversationHistory.push(message);
  }

  private toAnthropicMessages(): MessageParam[] {
    return this.conversationHistory.map((msg) => {
      // Build content blocks
      const content: Anthropic.ContentBlockParam[] = [];

      // Add text content
      if (typeof msg.content === "string") {
        if (msg.content) {
          content.push({ type: "text", text: msg.content });
        }
      } else {
        for (const block of msg.content) {
          if (block.type === "text" && block.text) {
            content.push({ type: "text", text: block.text });
          } else if (block.type === "image" && block.source) {
            content.push({
              type: "image",
              source: {
                type: "base64",
                media_type: block.source.media_type,
                data: block.source.data,
              },
            });
          }
        }
      }

      // Add tool use blocks
      if (msg.toolCalls) {
        for (const tc of msg.toolCalls) {
          content.push({
            type: "tool_use",
            id: tc.id,
            name: tc.name,
            input: tc.input,
          });
        }
      }

      // Add tool result blocks
      if (msg.toolResults) {
        for (const tr of msg.toolResults) {
          content.push({
            type: "tool_result",
            tool_use_id: tr.toolUseId,
            content: tr.content,
            is_error: tr.isError,
          });
        }
      }

      return {
        role: msg.role,
        content,
      };
    });
  }

  async *sendMessage(
    content: string | MessageContent[],
    config?: Partial<AgentConfig>,
    onEvent?: (event: StreamEvent) => void
  ): AsyncGenerator<string, ChatMessage, unknown> {
    const model = config?.model ?? this.defaultModel;
    const systemPrompt = config?.systemPrompt;
    const tools = config?.tools ?? this.tools;
    const maxIterations = 10; // Prevent infinite loops

    const userMessage: ChatMessage = {
      id: generateId(),
      role: "user",
      content,
      timestamp: Date.now(),
    };

    this.conversationHistory.push(userMessage);

    for (let iteration = 0; iteration < maxIterations; iteration++) {
      const messages = this.toAnthropicMessages();

      // Build request params
      const requestParams: Anthropic.Messages.MessageCreateParams = {
        model,
        max_tokens: config?.maxTokens ?? 4096,
        temperature: config?.temperature,
        system: systemPrompt,
        messages,
      };

      // Add tools if available
      if (tools && tools.length > 0) {
        requestParams.tools = toolsToApiSchemas(tools);
      }

      const stream = await this.client.messages.stream(requestParams);

      let fullContent = "";
      const toolCalls: ToolCallInfo[] = [];

      for await (const event of stream) {
        const streamEvent = this.parseStreamEvent(event, toolCalls);

        if (streamEvent) {
          onEvent?.(streamEvent);

          if (streamEvent.type === "content_block_delta" && streamEvent.content) {
            fullContent += streamEvent.content;
            yield streamEvent.content;
          }
        }
      }

      const finalMessage = await stream.finalMessage();

      // Check if there are tool calls to execute
      if (toolCalls.length > 0) {
        // Add assistant message with tool calls
        const assistantMessage: ChatMessage = {
          id: finalMessage.id,
          role: "assistant",
          content: fullContent,
          timestamp: Date.now(),
          toolCalls,
        };
        this.conversationHistory.push(assistantMessage);

        // Execute tools and collect results
        const toolResults: ToolResultInfo[] = [];
        for (const tc of toolCalls) {
          onEvent?.({
            type: "tool_use",
            toolCall: tc,
          });

          try {
            const result = await executeTool(
              tc.name,
              tc.input,
              {
                cwd: this.toolCallContext?.cwd ?? process.cwd(),
                permissionContext: this.toolCallContext?.permissionContext ?? { mode: "ask" },
                abortSignal: this.toolCallContext?.abortSignal,
                onProgress: this.toolCallContext?.onProgress,
                env: this.toolCallContext?.env,
                timeout: this.toolCallContext?.timeout,
              }
            );

            const resultContent = result.success
              ? typeof result.result === "string"
                ? result.result
                : JSON.stringify(result.result, null, 2)
              : result.error ?? "Tool execution failed";

            const toolResult: ToolResultInfo = {
              toolUseId: result.toolUseId,
              content: resultContent,
              isError: !result.success,
            };
            toolResults.push(toolResult);

            onEvent?.({
              type: "tool_result",
              toolResult,
            });
          } catch (error) {
            const toolResult: ToolResultInfo = {
              toolUseId: tc.id,
              content: error instanceof Error ? error.message : String(error),
              isError: true,
            };
            toolResults.push(toolResult);

            onEvent?.({
              type: "tool_result",
              toolResult,
            });
          }
        }

        // Add user message with tool results
        const toolResultMessage: ChatMessage = {
          id: generateId(),
          role: "user",
          content: "",
          timestamp: Date.now(),
          toolResults,
        };
        this.conversationHistory.push(toolResultMessage);

        // Continue the loop to get the next response
        continue;
      }

      // No tool calls, we're done
      const assistantMessage: ChatMessage = {
        id: finalMessage.id,
        role: "assistant",
        content: fullContent,
        timestamp: Date.now(),
      };

      this.conversationHistory.push(assistantMessage);

      return assistantMessage;
    }

    // Max iterations reached
    throw new Error("Maximum tool call iterations reached");
  }

  private parseStreamEvent(
    event: Anthropic.RawMessageStreamEvent,
    toolCalls: ToolCallInfo[]
  ): StreamEvent | null {
    switch (event.type) {
      case "message_start":
        return {
          type: "message_start",
          usage: {
            inputTokens: event.message.usage.input_tokens,
            outputTokens: event.message.usage.output_tokens,
          },
        };

      case "content_block_start":
        // Handle tool_use block start
        if (event.content_block.type === "tool_use") {
          const tc: ToolCallInfo = {
            id: event.content_block.id,
            name: event.content_block.name,
            input: {},
          };
          // Store by index for later accumulation
          toolCalls[event.index] = tc;
        }
        return { type: "content_block_start" };

      case "content_block_delta":
        if (event.delta.type === "text_delta") {
          return {
            type: "content_block_delta",
            content: event.delta.text,
          };
        }
        // Handle tool input delta
        if (event.delta.type === "input_json_delta") {
          const tc = toolCalls[event.index];
          if (tc) {
            try {
              // Accumulate partial JSON
              const partialJson = event.delta.partial_json;
              if (partialJson) {
                // Try to parse the accumulated input
                tc.input = JSON.parse(partialJson);
              }
            } catch {
              // Partial JSON - keep existing input
              // The full JSON will be available at content_block_stop
            }
          }
        }
        return null;

      case "content_block_stop": {
        // Finalize tool input if this was a tool_use block
        const tc = toolCalls[event.index];
        if (tc && Object.keys(tc.input).length === 0) {
          // Input might not have been fully parsed, try to get from final message
          // This is a fallback - the input should have been accumulated above
        }
        return { type: "content_block_stop" };
      }

      case "message_delta": {
        const usage = event.usage;
        return {
          type: "message_delta",
          usage: {
            inputTokens: 0,
            outputTokens: usage?.output_tokens ?? 0,
          },
        };
      }

      case "message_stop":
        return { type: "message_stop" };

      default:
        return null;
    }
  }
}

// ============================================================================
// OpenAI-Compatible Client (DeepSeek, OpenAI, etc.)
// ============================================================================

export class OpenAICompatibleClient implements BaseClient {
  private client: OpenAI;
  private defaultModel: string;
  private conversationHistory: ChatMessage[] = [];
  private tools?: ToolDefinition[];
  private toolCallContext?: Partial<ToolCallContext>;

  constructor(config: ClientConfig) {
    if (!config.apiKey) {
      throw new Error("API key is required");
    }

    if (!config.baseUrl) {
      throw new Error("Base URL is required for OpenAI-compatible providers");
    }

    console.log("[OpenAICompatibleClient] Initializing with:", {
      baseUrl: config.baseUrl,
      defaultModel: config.defaultModel || "gpt-4o",
      apiKeyPrefix: config.apiKey.substring(0, 10) + "...",
      hasTools: !!config.tools?.length,
    });

    this.client = new OpenAI({
      apiKey: config.apiKey,
      baseURL: config.baseUrl,
      maxRetries: config.maxRetries ?? 3,
      timeout: config.timeout ?? 120000,
      dangerouslyAllowBrowser: false,  // This runs in main process
    });
    this.defaultModel = config.defaultModel ?? "gpt-4o";
    this.tools = config.tools;
    this.toolCallContext = config.toolCallContext;
  }

  getHistory(): ChatMessage[] {
    return [...this.conversationHistory];
  }

  clearHistory(): void {
    this.conversationHistory = [];
  }

  addToHistory(message: ChatMessage): void {
    this.conversationHistory.push(message);
  }

  private toOpenAIMessages(systemPrompt?: string): OpenAI.Chat.Completions.ChatCompletionMessageParam[] {
    const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [];

    // Add system prompt if provided
    if (systemPrompt) {
      messages.push({
        role: "system",
        content: systemPrompt,
      });
    }

    // Add conversation history
    for (const msg of this.conversationHistory) {
      // Build content
      let content: string | OpenAI.Chat.Completions.ChatCompletionContentPart[];
      if (typeof msg.content === "string") {
        content = msg.content;
      } else {
        content = msg.content.map((block) => {
          if (block.type === "text") {
            return { type: "text" as const, text: block.text ?? "" };
          }
          if (block.type === "image" && block.source) {
            return {
              type: "image_url" as const,
              image_url: {
                url: `data:${block.source.media_type};base64,${block.source.data}`,
              },
            };
          }
          return { type: "text" as const, text: "" };
        });
      }

      // Add message with tool calls or tool results
      if (msg.toolCalls && msg.toolCalls.length > 0) {
        messages.push({
          role: "assistant",
          content: typeof content === "string" ? content : content.filter(c => c.type === "text").map(c => (c as { type: "text"; text: string }).text).join(""),
          tool_calls: msg.toolCalls.map(tc => ({
            id: tc.id,
            type: "function" as const,
            function: {
              name: tc.name,
              arguments: JSON.stringify(tc.input),
            },
          })),
        });
      } else if (msg.toolResults && msg.toolResults.length > 0) {
        for (const tr of msg.toolResults) {
          messages.push({
            role: "tool" as const,
            tool_call_id: tr.toolUseId,
            content: tr.content,
          });
        }
      } else {
        messages.push({
          role: msg.role as "user" | "assistant",
          content,
        });
      }
    }

    return messages;
  }

  async *sendMessage(
    content: string | MessageContent[],
    config?: Partial<AgentConfig>,
    onEvent?: (event: StreamEvent) => void
  ): AsyncGenerator<string, ChatMessage, unknown> {
    const model = config?.model ?? this.defaultModel;
    const systemPrompt = config?.systemPrompt;
    const tools = config?.tools ?? this.tools;
    const maxIterations = 10;

    const userMessage: ChatMessage = {
      id: generateId(),
      role: "user",
      content,
      timestamp: Date.now(),
    };

    this.conversationHistory.push(userMessage);

    for (let iteration = 0; iteration < maxIterations; iteration++) {
      const messages = this.toOpenAIMessages(systemPrompt);

      // Build request params
      const requestParams: OpenAI.Chat.Completions.ChatCompletionCreateParams = {
        model,
        messages,
        max_tokens: config?.maxTokens ?? 4096,
        temperature: config?.temperature,
      };

      // Add tools if available
      if (tools && tools.length > 0) {
        requestParams.tools = toolsToApiSchemas(tools).map(t => ({
          type: "function" as const,
          function: {
            name: t.name,
            description: t.description,
            parameters: t.input_schema,
          },
        }));
      }

      // Create streaming completion
      const stream = await this.client.chat.completions.create({
        ...requestParams,
        stream: true,
      });

      let fullContent = "";
      const toolCalls: ToolCallInfo[] = [];

      // Emit message_start event
      onEvent?.({ type: "message_start" });

      for await (const chunk of stream) {
        const delta = chunk.choices[0]?.delta;

        if (delta?.content) {
          fullContent += delta.content;

          const streamEvent: StreamEvent = {
            type: "content_block_delta",
            content: delta.content,
          };
          onEvent?.(streamEvent);
          yield delta.content;
        }

        // Handle tool calls
        if (delta?.tool_calls) {
          for (const tc of delta.tool_calls) {
            let existingTc = toolCalls.find(t => t.id === tc.id);
            if (!existingTc && tc.id) {
              existingTc = {
                id: tc.id,
                name: tc.function?.name ?? "",
                input: {},
              };
              toolCalls.push(existingTc);
            }
            if (existingTc && tc.function?.arguments) {
              // Accumulate arguments
              try {
                existingTc.input = JSON.parse(
                  JSON.stringify(existingTc.input) + tc.function.arguments
                );
              } catch {
                // Partial JSON
              }
            }
          }
        }

        // Check for finish reason
        const finishReason = chunk.choices[0]?.finish_reason;
        if (finishReason) {
          onEvent?.({ type: "message_stop" });
        }
      }

      // Check if there are tool calls to execute
      if (toolCalls.length > 0) {
        // Add assistant message with tool calls
        const assistantMessage: ChatMessage = {
          id: generateId(),
          role: "assistant",
          content: fullContent,
          timestamp: Date.now(),
          toolCalls,
        };
        this.conversationHistory.push(assistantMessage);

        // Execute tools and collect results
        const toolResults: ToolResultInfo[] = [];
        for (const tc of toolCalls) {
          onEvent?.({
            type: "tool_use",
            toolCall: tc,
          });

          try {
            const result = await executeTool(
              tc.name,
              tc.input,
              {
                cwd: this.toolCallContext?.cwd ?? process.cwd(),
                permissionContext: this.toolCallContext?.permissionContext ?? { mode: "ask" },
                abortSignal: this.toolCallContext?.abortSignal,
                onProgress: this.toolCallContext?.onProgress,
                env: this.toolCallContext?.env,
                timeout: this.toolCallContext?.timeout,
              }
            );

            const resultContent = result.success
              ? typeof result.result === "string"
                ? result.result
                : JSON.stringify(result.result, null, 2)
              : result.error ?? "Tool execution failed";

            const toolResult: ToolResultInfo = {
              toolUseId: result.toolUseId,
              content: resultContent,
              isError: !result.success,
            };
            toolResults.push(toolResult);

            onEvent?.({
              type: "tool_result",
              toolResult,
            });
          } catch (error) {
            const toolResult: ToolResultInfo = {
              toolUseId: tc.id,
              content: error instanceof Error ? error.message : String(error),
              isError: true,
            };
            toolResults.push(toolResult);

            onEvent?.({
              type: "tool_result",
              toolResult,
            });
          }
        }

        // Add user message with tool results
        const toolResultMessage: ChatMessage = {
          id: generateId(),
          role: "user",
          content: "",
          timestamp: Date.now(),
          toolResults,
        };
        this.conversationHistory.push(toolResultMessage);

        // Continue the loop to get the next response
        continue;
      }

      // No tool calls, we're done
      const assistantMessage: ChatMessage = {
        id: generateId(),
        role: "assistant",
        content: fullContent,
        timestamp: Date.now(),
      };

      this.conversationHistory.push(assistantMessage);

      return assistantMessage;
    }

    throw new Error("Maximum tool call iterations reached");
  }
}

// ============================================================================
// Factory Function
// ============================================================================

/**
 * Create a client instance based on API type
 */
export function createClaudeClient(config: ClientConfig): BaseClient {
  const apiType = config.api || "anthropic-messages";

  if (apiType === "openai-completions") {
    return new OpenAICompatibleClient(config);
  }

  return new AnthropicClient(config);
}

// ============================================================================
// Helpers
// ============================================================================

function generateId(): string {
  return `msg_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

// Re-export types
export type { Anthropic };
