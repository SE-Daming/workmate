// Types for Workmate Core
// Central type definitions used across the application

// ============================================================================
// Message Types
// ============================================================================

export interface MessageContent {
  type: "text" | "image";
  text?: string;
  source?: ImageSource;
}

export interface ImageSource {
  type: "base64";
  media_type: string;
  data: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string | MessageContent[];
  timestamp: number;
  isStreaming?: boolean;
}

// ============================================================================
// Conversation Types
// ============================================================================

export interface Conversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
  model: string;
  systemPrompt?: string;
}

// ============================================================================
// Settings Types
// ============================================================================

export interface APIProvider {
  id: string;
  name: string;
  apiKey: string;
  baseUrl: string;
  isActive: boolean;
}

export interface CustomModel {
  id: string;
  name: string;
  description: string;
}

export interface AppSettings {
  providers: APIProvider[];
  model: string;
  useCustomModel: boolean;
  customModels: CustomModel[];
  theme: "system" | "light" | "dark";
  language: string;
  permissions: "ask" | "allow-read" | "allow-all";
}

// ============================================================================
// Stream Types
// ============================================================================

export type StreamEventType =
  | "content_block_start"
  | "content_block_delta"
  | "content_block_stop"
  | "message_start"
  | "message_delta"
  | "message_stop"
  | "error";

export interface StreamEvent {
  type: StreamEventType;
  content?: string;
  message?: ChatMessage;
  usage?: TokenUsage;
  error?: string;
}

export interface TokenUsage {
  inputTokens: number;
  outputTokens: number;
}

// ============================================================================
// Tool Types (Phase 1.3)
// ============================================================================

export interface Tool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  execute: (params: unknown) => Promise<unknown>;
}

export interface ToolResult {
  toolName: string;
  result: unknown;
  error?: string;
}

// ============================================================================
// MCP Types (Phase 1.4)
// ============================================================================

export interface MCPServerConfig {
  id: string;
  name: string;
  transport: "stdio" | "http";
  command?: string;
  args?: string[];
  url?: string;
  env?: Record<string, string>;
}

export interface MCPTool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  serverId: string;
}

// ============================================================================
// Skill Types (Phase 1.5)
// ============================================================================

export interface Skill {
  id: string;
  name: string;
  description: string;
  prompt: string;
  isBuiltIn: boolean;
}

// ============================================================================
// Error Types
// ============================================================================

export class WorkmateError extends Error {
  constructor(
    message: string,
    public code: string,
    public details?: unknown
  ) {
    super(message);
    this.name = "WorkmateError";
  }
}

export class APIError extends WorkmateError {
  constructor(message: string, details?: unknown) {
    super(message, "API_ERROR", details);
    this.name = "APIError";
  }
}

export class ConfigurationError extends WorkmateError {
  constructor(message: string, details?: unknown) {
    super(message, "CONFIG_ERROR", details);
    this.name = "ConfigurationError";
  }
}
