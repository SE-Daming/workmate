/**
 * MCP Module
 *
 * Model Context Protocol integration for Workmate
 */

// Types
export * from "./types";

// Client
export {
  createClient,
  MCPServerConnection,
  createMCPServerConnection,
} from "./client";

// Manager
export {
  MCPManager,
  getMCPManager,
  initializeMCPManager,
} from "./manager";

// Tool Integration
export {
  mcpToolToWorkmateTool,
  convertMCPTools,
  registerMCPTools,
} from "./tools";
