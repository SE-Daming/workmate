// Agent module - Claude API integration with OpenAI-compatible support
// Reference: OpenClaw's implementation

import Anthropic from "@anthropic-ai/sdk";
import type { MessageParam } from "@anthropic-ai/sdk/resources/messages";
import OpenAI from "openai";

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
}

export interface StreamEvent {
  type: "content_block_start" | "content_block_delta" | "content_block_stop" | "message_start" | "message_delta" | "message_stop";
  content?: string;
  message?: ChatMessage;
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
}

export interface ClientConfig {
  apiKey: string;
  baseUrl?: string;
  defaultModel?: string;
  maxRetries?: number;
  timeout?: number;
  api?: ApiType;  // API type to use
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
// Anthropic Client (Claude)
// ============================================================================

export class AnthropicClient implements BaseClient {
  private client: Anthropic;
  private defaultModel: string;
  private conversationHistory: ChatMessage[] = [];

  constructor(config: ClientConfig) {
    if (!config.apiKey) {
      throw new Error("API key is required");
    }

    console.log("[AnthropicClient] Initializing with:", {
      baseUrl: config.baseUrl || "https://api.anthropic.com",
      defaultModel: config.defaultModel || "claude-sonnet-4-20250514",
      apiKeyPrefix: config.apiKey.substring(0, 10) + "...",
    });

    this.client = new Anthropic({
      apiKey: config.apiKey,
      baseURL: config.baseUrl || undefined,
      maxRetries: config.maxRetries ?? 3,
      timeout: config.timeout ?? 120000,
    });
    this.defaultModel = config.defaultModel ?? "claude-sonnet-4-20250514";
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
      if (typeof msg.content === "string") {
        return {
          role: msg.role,
          content: msg.content,
        };
      }

      const content = msg.content.map((block) => {
        if (block.type === "text") {
          return { type: "text" as const, text: block.text ?? "" };
        }
        if (block.type === "image" && block.source) {
          return {
            type: "image" as const,
            source: {
              type: "base64" as const,
              media_type: block.source.media_type,
              data: block.source.data,
            },
          };
        }
        return { type: "text" as const, text: "" };
      });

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

    const userMessage: ChatMessage = {
      id: generateId(),
      role: "user",
      content,
      timestamp: Date.now(),
    };

    this.conversationHistory.push(userMessage);
    const messages = this.toAnthropicMessages();

    const stream = await this.client.messages.stream({
      model,
      max_tokens: config?.maxTokens ?? 4096,
      temperature: config?.temperature,
      system: systemPrompt,
      messages,
    });

    let fullContent = "";

    for await (const event of stream) {
      const streamEvent = this.parseStreamEvent(event);

      if (streamEvent) {
        onEvent?.(streamEvent);

        if (streamEvent.type === "content_block_delta" && streamEvent.content) {
          fullContent += streamEvent.content;
          yield streamEvent.content;
        }
      }
    }

    const finalMessage = await stream.finalMessage();

    const assistantMessage: ChatMessage = {
      id: finalMessage.id,
      role: "assistant",
      content: fullContent,
      timestamp: Date.now(),
    };

    this.conversationHistory.push(assistantMessage);

    return assistantMessage;
  }

  private parseStreamEvent(event: Anthropic.RawMessageStreamEvent): StreamEvent | null {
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
        return { type: "content_block_start" };

      case "content_block_delta":
        if (event.delta.type === "text_delta") {
          return {
            type: "content_block_delta",
            content: event.delta.text,
          };
        }
        return null;

      case "content_block_stop":
        return { type: "content_block_stop" };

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
    });

    this.client = new OpenAI({
      apiKey: config.apiKey,
      baseURL: config.baseUrl,
      maxRetries: config.maxRetries ?? 3,
      timeout: config.timeout ?? 120000,
      dangerouslyAllowBrowser: false,  // This runs in main process
    });
    this.defaultModel = config.defaultModel ?? "gpt-4o";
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
      if (typeof msg.content === "string") {
        messages.push({
          role: msg.role as "user" | "assistant",
          content: msg.content,
        });
      } else {
        // Handle multimodal content
        const content: OpenAI.Chat.Completions.ChatCompletionContentPart[] = msg.content.map((block) => {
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

    const userMessage: ChatMessage = {
      id: generateId(),
      role: "user",
      content,
      timestamp: Date.now(),
    };

    this.conversationHistory.push(userMessage);
    const messages = this.toOpenAIMessages(systemPrompt);

    // Create streaming completion
    const stream = await this.client.chat.completions.create({
      model,
      messages,
      max_tokens: config?.maxTokens ?? 4096,
      temperature: config?.temperature,
      stream: true,
    });

    let fullContent = "";

    // Emit message_start event
    onEvent?.({ type: "message_start" });

    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta?.content;

      if (delta) {
        fullContent += delta;

        const streamEvent: StreamEvent = {
          type: "content_block_delta",
          content: delta,
        };
        onEvent?.(streamEvent);
        yield delta;
      }

      // Check for finish reason
      const finishReason = chunk.choices[0]?.finish_reason;
      if (finishReason) {
        onEvent?.({ type: "message_stop" });
      }
    }

    const assistantMessage: ChatMessage = {
      id: generateId(),
      role: "assistant",
      content: fullContent,
      timestamp: Date.now(),
    };

    this.conversationHistory.push(assistantMessage);

    return assistantMessage;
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
