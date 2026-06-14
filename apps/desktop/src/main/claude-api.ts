/**
 * Main process Claude API service
 * Handles API calls and streaming via IPC
 */
import { ipcMain, BrowserWindow } from "electron";
import { createClaudeClient, type ChatMessage, type StreamEvent, type ApiType } from "@workmate/core/agent";
import type { ClientConfig } from "@workmate/core/agent";

// Extended StreamEvent type with error support
interface ExtendedStreamEvent {
  type: StreamEvent["type"] | "error";
  content?: string;
  error?: string;
}

// Store active streams for cancellation
const activeStreams = new Map<string, AbortController>();

/**
 * Register IPC handlers for Claude API
 */
export function registerClaudeAPIHandlers(): void {
  // Send message with streaming (legacy - uses internal history)
  ipcMain.handle(
    "claude:sendMessage",
    async (event, { providerId, config, content, agentConfig, requestId }: {
      providerId: string;
      config: ClientConfig & { api?: ApiType };
      content: string;
      agentConfig?: {
        model?: string;
        systemPrompt?: string;
        maxTokens?: number;
        temperature?: number;
      };
      requestId: string;
    }) => {
      console.log("[ClaudeAPI] sendMessage (legacy) called:", {
        providerId,
        model: agentConfig?.model || config.defaultModel,
        requestId,
      });

      // Create a fresh client for each request (no history persistence)
      const client = createClaudeClient(config);
      const abortController = new AbortController();
      activeStreams.set(requestId, abortController);

      try {
        let fullContent = "";
        const window = BrowserWindow.fromWebContents(event.sender);

        // Stream the response
        for await (const chunk of client.sendMessage(content, agentConfig)) {
          fullContent += chunk;

          // Send chunk to renderer
          window?.webContents.send(`claude:stream:${requestId}`, {
            type: "content_block_delta",
            content: chunk,
          } as ExtendedStreamEvent);
        }

        // Send completion event
        window?.webContents.send(`claude:stream:${requestId}`, {
          type: "message_stop",
        } as ExtendedStreamEvent);

        // Return final message
        const history = client.getHistory();
        console.log("[ClaudeAPI] Message completed, total length:", fullContent.length);
        return history[history.length - 1];
      } catch (error) {
        console.error("[ClaudeAPI] Error:", error);

        const window = BrowserWindow.fromWebContents(event.sender);
        const errorMessage = formatAPIError(error);
        window?.webContents.send(`claude:stream:${requestId}`, {
          type: "error",
          error: errorMessage,
        } as ExtendedStreamEvent);
        throw new Error(errorMessage);
      } finally {
        activeStreams.delete(requestId);
      }
    }
  );

  // Send message with explicit conversation history
  ipcMain.handle(
    "claude:sendMessageWithHistory",
    async (event, { providerId, config, content, history, agentConfig, requestId }: {
      providerId: string;
      config: ClientConfig & { api?: ApiType };
      content: string;
      history: ChatMessage[];
      agentConfig?: {
        model?: string;
        systemPrompt?: string;
        maxTokens?: number;
        temperature?: number;
      };
      requestId: string;
    }) => {
      console.log("[ClaudeAPI] sendMessageWithHistory called:", {
        providerId,
        model: agentConfig?.model || config.defaultModel,
        historyLength: history?.length || 0,
        requestId,
      });

      // Create a fresh client for each request
      const client = createClaudeClient(config);

      // Load the conversation history into the client
      if (history && history.length > 0) {
        for (const msg of history) {
          client.addToHistory(msg);
        }
      }

      const abortController = new AbortController();
      activeStreams.set(requestId, abortController);

      try {
        let fullContent = "";
        const window = BrowserWindow.fromWebContents(event.sender);

        // Stream the response
        for await (const chunk of client.sendMessage(content, agentConfig)) {
          fullContent += chunk;

          // Send chunk to renderer
          window?.webContents.send(`claude:stream:${requestId}`, {
            type: "content_block_delta",
            content: chunk,
          } as ExtendedStreamEvent);
        }

        // Send completion event
        window?.webContents.send(`claude:stream:${requestId}`, {
          type: "message_stop",
        } as ExtendedStreamEvent);

        // Return final message
        const updatedHistory = client.getHistory();
        console.log("[ClaudeAPI] Message completed, total length:", fullContent.length);
        return updatedHistory[updatedHistory.length - 1];
      } catch (error) {
        console.error("[ClaudeAPI] Error:", error);

        const window = BrowserWindow.fromWebContents(event.sender);
        const errorMessage = formatAPIError(error);
        window?.webContents.send(`claude:stream:${requestId}`, {
          type: "error",
          error: errorMessage,
        } as ExtendedStreamEvent);
        throw new Error(errorMessage);
      } finally {
        activeStreams.delete(requestId);
      }
    }
  );

  // Cancel active stream
  ipcMain.handle("claude:cancel", (_event, { requestId }: { requestId: string }) => {
    const controller = activeStreams.get(requestId);
    if (controller) {
      controller.abort();
      activeStreams.delete(requestId);
      return true;
    }
    return false;
  });
}

/**
 * Format API error for user-friendly display
 */
function formatAPIError(error: unknown): string {
  if (error instanceof Error) {
    const message = error.message;

    // Common API errors
    if (message.includes("401") || message.includes("invalid_api_key")) {
      return "Invalid API key. Please check your API key in Settings.";
    }
    if (message.includes("403") || message.includes("permission")) {
      return "Permission denied. Your API key may not have access to this model.";
    }
    if (message.includes("404")) {
      return "API endpoint not found. Please check the base URL in Settings.";
    }
    if (message.includes("429") || message.includes("rate_limit")) {
      return "Rate limit exceeded. Please wait a moment and try again.";
    }
    if (message.includes("500") || message.includes("internal_error")) {
      return "Server error. Please try again later.";
    }
    if (message.includes("ENOTFOUND") || message.includes("ECONNREFUSED")) {
      return "Could not connect to API server. Please check your network connection and base URL.";
    }
    if (message.includes("timeout")) {
      return "Request timed out. Please try again.";
    }

    // Return the original message if no specific handling
    return message;
  }

  return String(error);
}
