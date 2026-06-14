import { contextBridge, ipcRenderer } from "electron";

// Types for Claude API (matching @workmate/core types)
export type ApiType = "anthropic-messages" | "openai-completions";

export interface ClientConfig {
  apiKey: string;
  baseUrl?: string;
  defaultModel?: string;
  maxRetries?: number;
  timeout?: number;
  api?: ApiType;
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
  toolCalls?: ToolCallInfo[];
  toolResults?: ToolResultInfo[];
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
  type: "content_block_start" | "content_block_delta" | "content_block_stop" | "message_start" | "message_delta" | "message_stop" | "error" | "tool_use" | "tool_result";
  content?: string;
  message?: ChatMessage;
  usage?: {
    inputTokens: number;
    outputTokens: number;
  };
  error?: string;
  toolCall?: ToolCallInfo;
  toolResult?: ToolResultInfo;
}

// Types for Memory API
export interface Conversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
  model: string;
  systemPrompt?: string;
}

// Types for Provider configuration
export interface ProviderConfig {
  id: string;
  name: string;
  baseUrl: string;
  apiKey: string;
  api: "anthropic-messages" | "openai-completions";
  isActive: boolean;
  models: ProviderModel[];
}

export interface ProviderModel {
  id: string;
  name: string;
  description?: string;
  contextWindow?: number;
  maxTokens?: number;
}

export interface CustomModel {
  id: string;
  name: string;
  providerId: string;
}

export interface AppSettings {
  providers: ProviderConfig[];
  model: string;  // Format: "provider/model"
  customModels: CustomModel[];
  theme: "system" | "light" | "dark";
  language: string;
  permissions: "ask" | "allow-read" | "allow-all";
}

// Tool types
export interface ToolDefinition {
  name: string;
  description: string;
  inputSchema: unknown;
}

export interface ToolCallContext {
  cwd?: string;
  permissionMode?: "ask" | "allow-read" | "allow-all";
  timeout?: number;
}

// Generate unique request ID
function generateRequestId(): string {
  return `req_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

// Expose protected methods to the renderer process
contextBridge.exposeInMainWorld("electronAPI", {
  // Platform info
  platform: process.platform,

  // IPC communication
  send: (channel: string, data: unknown) => {
    ipcRenderer.send(channel, data);
  },

  on: (channel: string, callback: (...args: unknown[]) => void) => {
    ipcRenderer.on(channel, (_event, ...args) => callback(...args));
  },

  off: (channel: string, callback: (...args: unknown[]) => void) => {
    ipcRenderer.removeListener(channel, callback);
  },

  invoke: (channel: string, data?: unknown) => {
    return ipcRenderer.invoke(channel, data);
  },

  // Claude API methods
  claude: {
    /**
     * Send a message and stream the response
     */
    sendMessage: async (
      providerId: string,
      config: ClientConfig,
      content: string,
      agentConfig?: AgentConfig,
      onStream?: (event: StreamEvent) => void,
      tools?: ToolDefinition[],
      toolCallContext?: ToolCallContext
    ): Promise<ChatMessage> => {
      const requestId = generateRequestId();

      // Set up stream listener if provided
      if (onStream) {
        const channel = `claude:stream:${requestId}`;
        const handler = (_event: unknown, streamEvent: StreamEvent) => {
          onStream(streamEvent);
        };
        ipcRenderer.on(channel, handler);

        // Clean up listener when done
        const cleanup = () => {
          ipcRenderer.removeListener(channel, handler);
        };

        try {
          const result = await ipcRenderer.invoke("claude:sendMessage", {
            providerId,
            config,
            content,
            agentConfig,
            requestId,
            tools,
            toolCallContext,
          });
          return result;
        } finally {
          cleanup();
        }
      }

      // No stream listener, just invoke
      return ipcRenderer.invoke("claude:sendMessage", {
        providerId,
        config,
        content,
        agentConfig,
        requestId,
        tools,
        toolCallContext,
      });
    },

    /**
     * Send a message with conversation history
     */
    sendMessageWithHistory: async (
      providerId: string,
      config: ClientConfig,
      content: string,
      history: ChatMessage[],
      agentConfig?: AgentConfig,
      onStream?: (event: StreamEvent) => void,
      tools?: ToolDefinition[],
      toolCallContext?: ToolCallContext
    ): Promise<ChatMessage> => {
      const requestId = generateRequestId();

      // Set up stream listener if provided
      if (onStream) {
        const channel = `claude:stream:${requestId}`;
        const handler = (_event: unknown, streamEvent: StreamEvent) => {
          onStream(streamEvent);
        };
        ipcRenderer.on(channel, handler);

        // Clean up listener when done
        const cleanup = () => {
          ipcRenderer.removeListener(channel, handler);
        };

        try {
          const result = await ipcRenderer.invoke("claude:sendMessageWithHistory", {
            providerId,
            config,
            content,
            history,
            agentConfig,
            requestId,
            tools,
            toolCallContext,
          });
          return result;
        } finally {
          cleanup();
        }
      }

      // No stream listener, just invoke
      return ipcRenderer.invoke("claude:sendMessageWithHistory", {
        providerId,
        config,
        content,
        history,
        agentConfig,
        requestId,
        tools,
        toolCallContext,
      });
    },

    /**
     * Cancel an active stream
     */
    cancel: (requestId: string): Promise<boolean> => {
      return ipcRenderer.invoke("claude:cancel", { requestId });
    },

    /**
     * Clear conversation history for a provider
     */
    clearHistory: (providerId: string): Promise<boolean> => {
      return ipcRenderer.invoke("claude:clearHistory", { providerId });
    },

    /**
     * Get conversation history for a provider
     */
    getHistory: (providerId: string): Promise<ChatMessage[]> => {
      return ipcRenderer.invoke("claude:getHistory", { providerId });
    },

    /**
     * Remove a client (when provider is removed)
     */
    removeClient: (providerId: string): Promise<boolean> => {
      return ipcRenderer.invoke("claude:removeClient", { providerId });
    },

    /**
     * Execute a tool directly
     */
    executeTool: (
      toolName: string,
      input: Record<string, unknown>,
      context: ToolCallContext
    ): Promise<{ success: boolean; result?: unknown; error?: string }> => {
      return ipcRenderer.invoke("claude:executeTool", { toolName, input, context });
    },

    /**
     * Get available tools
     */
    getTools: (): Promise<ToolDefinition[]> => {
      return ipcRenderer.invoke("claude:getTools");
    },
  },

  // Memory API methods
  memory: {
    /**
     * Initialize the memory store
     */
    initialize: (): Promise<boolean> => {
      return ipcRenderer.invoke("memory:initialize");
    },

    /**
     * Create a new conversation
     */
    createConversation: (title: string, model: string, systemPrompt?: string): Promise<Conversation> => {
      return ipcRenderer.invoke("memory:createConversation", { title, model, systemPrompt });
    },

    /**
     * Get a conversation by ID
     */
    getConversation: (id: string): Promise<Conversation | null> => {
      return ipcRenderer.invoke("memory:getConversation", { id });
    },

    /**
     * Update a conversation
     */
    updateConversation: (id: string, updates: Partial<Pick<Conversation, "title" | "model" | "systemPrompt">>): Promise<boolean> => {
      return ipcRenderer.invoke("memory:updateConversation", { id, updates });
    },

    /**
     * Delete a conversation
     */
    deleteConversation: (id: string): Promise<boolean> => {
      return ipcRenderer.invoke("memory:deleteConversation", { id });
    },

    /**
     * List conversations
     */
    listConversations: (limit?: number, offset?: number): Promise<Conversation[]> => {
      return ipcRenderer.invoke("memory:listConversations", { limit, offset });
    },

    /**
     * Search conversations
     */
    searchConversations: (query: string): Promise<Conversation[]> => {
      return ipcRenderer.invoke("memory:searchConversations", { query });
    },

    /**
     * Add a message to a conversation
     */
    addMessage: (conversationId: string, message: Omit<ChatMessage, "id" | "timestamp">): Promise<ChatMessage> => {
      return ipcRenderer.invoke("memory:addMessage", { conversationId, message });
    },

    /**
     * Get messages for a conversation
     */
    getMessages: (conversationId: string): Promise<ChatMessage[]> => {
      return ipcRenderer.invoke("memory:getMessages", { conversationId });
    },

    /**
     * Update a message
     */
    updateMessage: (messageId: string, content: string): Promise<boolean> => {
      return ipcRenderer.invoke("memory:updateMessage", { messageId, content });
    },

    /**
     * Delete a message
     */
    deleteMessage: (messageId: string): Promise<boolean> => {
      return ipcRenderer.invoke("memory:deleteMessage", { messageId });
    },

    /**
     * Clear all messages from a conversation
     */
    clearMessages: (conversationId: string): Promise<boolean> => {
      return ipcRenderer.invoke("memory:clearMessages", { conversationId });
    },

    /**
     * Get a setting
     */
    getSetting: <T>(key: string): Promise<T | null> => {
      return ipcRenderer.invoke("memory:getSetting", { key });
    },

    /**
     * Set a setting
     */
    setSetting: (key: string, value: unknown): Promise<boolean> => {
      return ipcRenderer.invoke("memory:setSetting", { key, value });
    },

    /**
     * Delete a setting
     */
    deleteSetting: (key: string): Promise<boolean> => {
      return ipcRenderer.invoke("memory:deleteSetting", { key });
    },

    /**
     * Get all settings
     */
    getAllSettings: (): Promise<Record<string, unknown>> => {
      return ipcRenderer.invoke("memory:getAllSettings");
    },

    /**
     * Load app settings
     */
    loadAppSettings: (): Promise<AppSettings | null> => {
      return ipcRenderer.invoke("memory:loadAppSettings");
    },

    /**
     * Save app settings
     */
    saveAppSettings: (settings: AppSettings): Promise<boolean> => {
      return ipcRenderer.invoke("memory:saveAppSettings", { settings });
    },

    /**
     * Get database statistics
     */
    getStats: (): Promise<{ conversations: number; messages: number; settings: number }> => {
      return ipcRenderer.invoke("memory:getStats");
    },

    /**
     * Close the memory store
     */
    close: (): Promise<boolean> => {
      return ipcRenderer.invoke("memory:close");
    },
  },
});
