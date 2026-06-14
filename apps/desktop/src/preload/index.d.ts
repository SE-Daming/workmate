import type { IpcRenderer } from "electron";

// Types for Claude API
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

export interface AppSettings {
  providers: Array<{
    id: string;
    name: string;
    apiKey: string;
    baseUrl: string;
    isActive: boolean;
  }>;
  model: string;
  useCustomModel: boolean;
  customModels: Array<{
    id: string;
    name: string;
    description: string;
  }>;
  theme: "system" | "light" | "dark";
  language: string;
  permissions: "ask" | "allow-read" | "allow-all";
}

interface ClaudeAPI {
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
}

interface MemoryAPI {
  initialize: () => Promise<boolean>;
  createConversation: (title: string, model: string, systemPrompt?: string) => Promise<Conversation>;
  getConversation: (id: string) => Promise<Conversation | null>;
  updateConversation: (id: string, updates: Partial<Pick<Conversation, "title" | "model" | "systemPrompt">>) => Promise<boolean>;
  deleteConversation: (id: string) => Promise<boolean>;
  listConversations: (limit?: number, offset?: number) => Promise<Conversation[]>;
  searchConversations: (query: string) => Promise<Conversation[]>;
  addMessage: (conversationId: string, message: Omit<ChatMessage, "id" | "timestamp">) => Promise<ChatMessage>;
  getMessages: (conversationId: string) => Promise<ChatMessage[]>;
  updateMessage: (messageId: string, content: string) => Promise<boolean>;
  deleteMessage: (messageId: string) => Promise<boolean>;
  clearMessages: (conversationId: string) => Promise<boolean>;
  getSetting: <T>(key: string) => Promise<T | null>;
  setSetting: (key: string, value: unknown) => Promise<boolean>;
  deleteSetting: (key: string) => Promise<boolean>;
  getAllSettings: () => Promise<Record<string, unknown>>;
  loadAppSettings: () => Promise<AppSettings | null>;
  saveAppSettings: (settings: AppSettings) => Promise<boolean>;
  getStats: () => Promise<{ conversations: number; messages: number; settings: number }>;
  close: () => Promise<boolean>;
}

interface ElectronAPI {
  platform: NodeJS.Platform;
  send: (channel: string, data: unknown) => void;
  on: (channel: string, callback: (...args: unknown[]) => void) => void;
  off: (channel: string, callback: (...args: unknown[]) => void) => void;
  invoke: (channel: string, data?: unknown) => Promise<unknown>;
  claude: ClaudeAPI;
  memory: MemoryAPI;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}

export type {
  ElectronAPI,
  ClaudeAPI,
  MemoryAPI,
  ClientConfig,
  AgentConfig,
  ChatMessage,
  StreamEvent,
  Conversation,
  AppSettings,
};
