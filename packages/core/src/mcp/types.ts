/**
 * MCP Types
 *
 * Types for Model Context Protocol integration
 */

import type { Transport } from "@modelcontextprotocol/sdk/shared/transport.js";
import type { Resource, ServerCapabilities, Tool } from "@modelcontextprotocol/sdk/types.js";

// ============================================================================
// Configuration Types
// ============================================================================

export type ConfigScope = "local" | "user" | "project" | "dynamic";

export type TransportType = "stdio" | "sse" | "http" | "ws";

/**
 * stdio transport configuration
 */
export interface StdioTransportConfig {
  type: "stdio";
  command: string;
  args?: string[];
  env?: Record<string, string>;
}

/**
 * SSE transport configuration
 */
export interface SSETransportConfig {
  type: "sse";
  url: string;
  headers?: Record<string, string>;
}

/**
 * HTTP transport configuration
 */
export interface HTTPTransportConfig {
  type: "http";
  url: string;
  headers?: Record<string, string>;
}

/**
 * WebSocket transport configuration
 */
export interface WebSocketTransportConfig {
  type: "ws";
  url: string;
  headers?: Record<string, string>;
}

/**
 * MCP Server Configuration
 */
export type MCPServerConfig =
  | StdioTransportConfig
  | SSETransportConfig
  | HTTPTransportConfig
  | WebSocketTransportConfig;

/**
 * Scoped MCP Server Configuration
 */
export interface ScopedMCPServerConfig extends MCPServerConfig {
  scope: ConfigScope;
  enabled?: boolean;
}

// ============================================================================
// Connection State Types
// ============================================================================

/**
 * Connected MCP Server
 */
export interface ConnectedMCPServer {
  type: "connected";
  name: string;
  capabilities: ServerCapabilities;
  serverInfo?: {
    name: string;
    version: string;
  };
  instructions?: string;
  config: ScopedMCPServerConfig;
  tools: MCPTool[];
  resources: Resource[];
}

/**
 * Failed MCP Server
 */
export interface FailedMCPServer {
  type: "failed";
  name: string;
  config: ScopedMCPServerConfig;
  error: string;
}

/**
 * Pending MCP Server (connecting)
 */
export interface PendingMCPServer {
  type: "pending";
  name: string;
  config: ScopedMCPServerConfig;
}

/**
 * Disabled MCP Server
 */
export interface DisabledMCPServer {
  type: "disabled";
  name: string;
  config: ScopedMCPServerConfig;
}

/**
 * MCP Server Connection State
 */
export type MCPServerConnection =
  | ConnectedMCPServer
  | FailedMCPServer
  | PendingMCPServer
  | DisabledMCPServer;

// ============================================================================
// Tool Types
// ============================================================================

/**
 * MCP Tool with server info
 */
export interface MCPTool extends Tool {
  serverName: string;
  originalName: string;
}

/**
 * Tool call result
 */
export interface MCPToolResult {
  content: Array<{
    type: "text" | "image" | "resource";
    text?: string;
    data?: string;
    mimeType?: string;
  }>;
  isError?: boolean;
}

// ============================================================================
// Client Options
// ============================================================================

/**
 * MCP Client Options
 */
export interface MCPClientOptions {
  /** Client name */
  name: string;
  /** Client version */
  version: string;
  /** Connection timeout in ms */
  timeout?: number;
  /** Root URI for the client */
  rootUri?: string;
  /** Logger instance */
  logger?: {
    debug: (message: string, ...args: unknown[]) => void;
    info: (message: string, ...args: unknown[]) => void;
    warn: (message: string, ...args: unknown[]) => void;
    error: (message: string, ...args: unknown[]) => void;
  };
}

// ============================================================================
// Manager Types
// ============================================================================

/**
 * MCP Manager Events
 */
export interface MCPManagerEvents {
  "server:connecting": (name: string) => void;
  "server:connected": (server: ConnectedMCPServer) => void;
  "server:failed": (server: FailedMCPServer) => void;
  "server:disconnected": (name: string) => void;
  "tools:updated": (tools: MCPTool[]) => void;
  "resources:updated": (resources: Resource[]) => void;
}

/**
 * MCP Manager Options
 */
export interface MCPManagerOptions extends MCPClientOptions {
  /** Auto-connect on add */
  autoConnect?: boolean;
  /** Reconnect on disconnect */
  autoReconnect?: boolean;
  /** Max reconnection attempts */
  maxReconnectAttempts?: number;
}
