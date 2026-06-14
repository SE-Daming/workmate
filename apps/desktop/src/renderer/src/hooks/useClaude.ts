import { useState, useCallback, useRef, useEffect } from "react";

// Types (matching preload)
export interface ClientConfig {
  apiKey: string;
  baseUrl?: string;
  defaultModel?: string;
  maxRetries?: number;
  timeout?: number;
}

export interface AgentConfig {
  model?: string;
  systemPrompt?: string;
  maxTokens?: number;
  temperature?: number;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: number;
  isStreaming?: boolean;
}

export interface StreamEvent {
  type: "content_block_start" | "content_block_delta" | "content_block_stop" | "message_start" | "message_delta" | "message_stop" | "error";
  content?: string;
  message?: ChatMessage;
  usage?: {
    inputTokens: number;
    outputTokens: number;
  };
  error?: string;
}

export interface UseClaudeOptions {
  providerId: string;
  apiKey: string;
  baseUrl?: string;
  model?: string;
  systemPrompt?: string;
  onError?: (error: Error) => void;
}

export interface UseClaudeReturn {
  messages: ChatMessage[];
  isLoading: boolean;
  isStreaming: boolean;
  error: Error | null;
  sendMessage: (content: string) => Promise<void>;
  clearMessages: () => void;
  cancelStream: () => void;
}

/**
 * React Hook for Claude API integration
 */
export function useClaude(options: UseClaudeOptions): UseClaudeReturn {
  const { providerId, apiKey, baseUrl, model, systemPrompt, onError } = options;

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const currentRequestId = useRef<string | null>(null);
  const streamingContent = useRef<string>("");
  const streamingMessageId = useRef<string | null>(null);

  // Load history on mount
  useEffect(() => {
    if (providerId && apiKey) {
      loadHistory();
    }
  }, [providerId, apiKey]);

  const loadHistory = async () => {
    try {
      const history = await window.electronAPI.claude.getHistory(providerId);
      setMessages(history);
    } catch (err) {
      console.error("Failed to load history:", err);
    }
  };

  const sendMessage = useCallback(async (content: string) => {
    if (!apiKey) {
      const err = new Error("API key is required");
      setError(err);
      onError?.(err);
      return;
    }

    setError(null);
    setIsLoading(true);
    setIsStreaming(true);

    // Add user message immediately
    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content,
      timestamp: Date.now(),
    };

    setMessages((prev) => [...prev, userMessage]);

    // Create placeholder for assistant message
    streamingMessageId.current = `assistant-${Date.now()}`;
    streamingContent.current = "";

    const assistantPlaceholder: ChatMessage = {
      id: streamingMessageId.current,
      role: "assistant",
      content: "",
      timestamp: Date.now(),
      isStreaming: true,
    };

    setMessages((prev) => [...prev, assistantPlaceholder]);

    const config: ClientConfig = {
      apiKey,
      baseUrl: baseUrl || "https://api.anthropic.com",
      defaultModel: model,
    };

    const agentConfig: AgentConfig = {
      model,
      systemPrompt,
      maxTokens: 4096,
    };

    try {
      currentRequestId.current = `req-${Date.now()}`;

      await window.electronAPI.claude.sendMessage(
        providerId,
        config,
        content,
        agentConfig,
        (event: StreamEvent) => {
          if (event.type === "content_block_delta" && event.content) {
            streamingContent.current += event.content;

            // Update the streaming message
            setMessages((prev) =>
              prev.map((msg) =>
                msg.id === streamingMessageId.current
                  ? { ...msg, content: streamingContent.current }
                  : msg
              )
            );
          }

          if (event.type === "message_stop" || event.type === "error") {
            setIsStreaming(false);

            // Mark message as complete
            setMessages((prev) =>
              prev.map((msg) =>
                msg.id === streamingMessageId.current
                  ? { ...msg, isStreaming: false }
                  : msg
              )
            );

            if (event.type === "error") {
              const err = new Error(event.error || "Stream error");
              setError(err);
              onError?.(err);
            }
          }
        }
      );
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      setError(error);
      onError?.(error);

      // Remove the placeholder message on error
      setMessages((prev) =>
        prev.filter((msg) => msg.id !== streamingMessageId.current)
      );
    } finally {
      setIsLoading(false);
      setIsStreaming(false);
      currentRequestId.current = null;
    }
  }, [providerId, apiKey, baseUrl, model, systemPrompt, onError]);

  const clearMessages = useCallback(async () => {
    await window.electronAPI.claude.clearHistory(providerId);
    setMessages([]);
  }, [providerId]);

  const cancelStream = useCallback(() => {
    if (currentRequestId.current) {
      window.electronAPI.claude.cancel(currentRequestId.current);
      currentRequestId.current = null;
      setIsStreaming(false);
      setIsLoading(false);
    }
  }, []);

  return {
    messages,
    isLoading,
    isStreaming,
    error,
    sendMessage,
    clearMessages,
    cancelStream,
  };
}

// Type declaration for window.electronAPI
declare global {
  interface Window {
    electronAPI: {
      platform: string;
      send: (channel: string, data: unknown) => void;
      on: (channel: string, callback: (...args: unknown[]) => void) => void;
      off: (channel: string, callback: (...args: unknown[]) => void) => void;
      invoke: (channel: string, data?: unknown) => Promise<unknown>;
      claude: {
        sendMessage: (
          providerId: string,
          config: ClientConfig,
          content: string,
          agentConfig?: AgentConfig,
          onStream?: (event: StreamEvent) => void
        ) => Promise<ChatMessage>;
        cancel: (requestId: string) => Promise<boolean>;
        clearHistory: (providerId: string) => Promise<boolean>;
        getHistory: (providerId: string) => Promise<ChatMessage[]>;
        removeClient: (providerId: string) => Promise<boolean>;
      };
    };
  }
}
