/**
 * MCP Manager
 *
 * Manages multiple MCP server connections
 */

import { EventEmitter } from "node:events";
import { MCPServerConnection, createMCPServerConnection } from "./client";
import type {
  MCPServerConnection as IMCPServerConnection,
  ScopedMCPServerConfig,
  MCPTool,
  MCPManagerOptions,
  MCPManagerEvents,
} from "./types";

/**
 * MCP Connection Manager
 *
 * Manages connections to multiple MCP servers
 */
export class MCPManager extends EventEmitter {
  private connections: Map<string, MCPServerConnection> = new Map();
  private options: MCPManagerOptions;

  constructor(options: MCPManagerOptions) {
    super();
    this.options = options;
  }

  /**
   * Add and connect to an MCP server
   */
  async addServer(name: string, config: ScopedMCPServerConfig): Promise<IMCPServerConnection> {
    this.emit("server:connecting", name);

    const connection = new MCPServerConnection(name, config, this.options);
    this.connections.set(name, connection);

    try {
      await connection.connect();
      const state = connection.state;

      if (state.type === "connected") {
        this.emit("server:connected", state);
        this.emit("tools:updated", this.getAllTools());
      } else if (state.type === "failed") {
        this.emit("server:failed", state);
      }

      return state;
    } catch (error) {
      const failedState: IMCPServerConnection = {
        type: "failed",
        name,
        config,
        error: error instanceof Error ? error.message : String(error),
      };
      this.emit("server:failed", failedState);
      return failedState;
    }
  }

  /**
   * Remove and disconnect from an MCP server
   */
  async removeServer(name: string): Promise<boolean> {
    const connection = this.connections.get(name);
    if (!connection) {
      return false;
    }

    await connection.disconnect();
    this.connections.delete(name);
    this.emit("server:disconnected", name);
    this.emit("tools:updated", this.getAllTools());

    return true;
  }

  /**
   * Get connection state for a server
   */
  getServer(name: string): IMCPServerConnection | undefined {
    return this.connections.get(name)?.state;
  }

  /**
   * Get all server connections
   */
  getAllServers(): IMCPServerConnection[] {
    return Array.from(this.connections.values()).map((c) => c.state);
  }

  /**
   * Get all connected servers
   */
  getConnectedServers(): IMCPServerConnection[] {
    return this.getAllServers().filter((s) => s.type === "connected");
  }

  /**
   * Get all tools from all connected servers
   */
  getAllTools(): MCPTool[] {
    const tools: MCPTool[] = [];

    for (const connection of this.connections.values()) {
      const state = connection.state;
      if (state.type === "connected") {
        tools.push(...state.tools);
      }
    }

    return tools;
  }

  /**
   * Get tools for a specific server
   */
  getServerTools(serverName: string): MCPTool[] {
    const connection = this.connections.get(serverName);
    const state = connection?.state;

    if (state?.type === "connected") {
      return state.tools;
    }

    return [];
  }

  /**
   * Call a tool on a specific server
   */
  async callTool(
    serverName: string,
    toolName: string,
    args: Record<string, unknown>
  ): Promise<unknown> {
    const connection = this.connections.get(serverName);

    if (!connection) {
      throw new Error(`Server not found: ${serverName}`);
    }

    if (connection.state.type !== "connected") {
      throw new Error(`Server not connected: ${serverName}`);
    }

    return connection.callTool(toolName, args);
  }

  /**
   * Reconnect a failed server
   */
  async reconnect(name: string): Promise<IMCPServerConnection> {
    const connection = this.connections.get(name);
    if (!connection) {
      throw new Error(`Server not found: ${name}`);
    }

    const config = connection.config;

    // Remove old connection
    await connection.disconnect();

    // Create new connection
    return this.addServer(name, config);
  }

  /**
   * Disconnect all servers
   */
  async disconnectAll(): Promise<void> {
    const promises = Array.from(this.connections.entries()).map(async ([name, connection]) => {
      await connection.disconnect();
      this.emit("server:disconnected", name);
    });

    await Promise.all(promises);
    this.connections.clear();
    this.emit("tools:updated", []);
  }

  /**
   * Check if a server is connected
   */
  isConnected(name: string): boolean {
    const connection = this.connections.get(name);
    return connection?.state.type === "connected";
  }

  /**
   * Get number of connections
   */
  size(): number {
    return this.connections.size;
  }
}

// Singleton instance
let managerInstance: MCPManager | null = null;

/**
 * Get the global MCP manager instance
 */
export function getMCPManager(options?: MCPManagerOptions): MCPManager {
  if (!managerInstance && options) {
    managerInstance = new MCPManager(options);
  }
  if (!managerInstance) {
    throw new Error("MCP Manager not initialized. Call getMCPManager with options first.");
  }
  return managerInstance;
}

/**
 * Initialize the MCP Manager
 */
export function initializeMCPManager(options: MCPManagerOptions): MCPManager {
  managerInstance = new MCPManager(options);
  return managerInstance;
}
