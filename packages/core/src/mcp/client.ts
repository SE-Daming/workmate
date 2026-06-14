/**
 * MCP Client
 *
 * Client implementation for Model Context Protocol
 */

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { ListRootsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import type {
  MCPServerConfig,
  ScopedMCPServerConfig,
  ConnectedMCPServer,
  MCPServerConnection,
  MCPTool,
  MCPClientOptions,
  MCPToolResult,
} from "./types";

const DEFAULT_TIMEOUT = 30000;

/**
 * Create an MCP client instance
 */
export function createClient(options: MCPClientOptions): Client {
  const client = new Client(
    {
      name: options.name,
      version: options.version,
    },
    {
      capabilities: {
        roots: {},
      },
    }
  );

  // Register ListRoots handler
  client.setRequestHandler(ListRootsRequestSchema, async () => ({
    roots: [
      {
        uri: options.rootUri ?? `file://${process.cwd()}`,
      },
    ],
  }));

  return client;
}

/**
 * Connect to an MCP server via stdio
 */
export async function connectStdio(
  client: Client,
  config: ScopedMCPServerConfig & { type: "stdio" }
): Promise<{ transport: StdioClientTransport; cleanup: () => Promise<void> }> {
  const transport = new StdioClientTransport({
    command: config.command,
    args: config.args,
    env: config.env ? { ...process.env, ...config.env } : process.env,
    stderr: "pipe",
  });

  await client.connect(transport);

  return {
    transport,
    cleanup: async () => {
      await client.close();
    },
  };
}

/**
 * MCP Server Connection
 *
 * Represents a connection to an MCP server
 */
export class MCPServerConnection {
  private client: Client | null = null;
  private transport: unknown = null;
  private _state: MCPServerConnection;
  private cleanup: (() => Promise<void>) | null = null;
  private options: MCPClientOptions;

  constructor(
    public readonly name: string,
    public readonly config: ScopedMCPServerConfig,
    options: MCPClientOptions
  ) {
    this.options = options;
    this._state = {
      type: "pending",
      name,
      config,
    };
  }

  /**
   * Get current connection state
   */
  get state(): MCPServerConnection {
    return this._state;
  }

  /**
   * Connect to the server
   */
  async connect(): Promise<void> {
    if (this._state.type === "connected") {
      return;
    }

    this._state = {
      type: "pending",
      name: this.name,
      config: this.config,
    };

    try {
      // Create client
      this.client = createClient(this.options);

      // Connect based on transport type
      if (this.config.type === "stdio") {
        const result = await this.connectStdio(this.config);
        this.transport = result.transport;
        this.cleanup = result.cleanup;
      } else {
        throw new Error(`Unsupported transport type: ${this.config.type}`);
      }

      // Get server info
      const serverInfo = this.client.getServerVersion();
      const capabilities = this.client.getServerCapabilities() ?? {};

      // Get tools and resources
      const tools = await this.listTools();
      const resources = await this.listResources();
      const instructions = await this.getInstructions();

      this._state = {
        type: "connected",
        name: this.name,
        capabilities,
        serverInfo: serverInfo
          ? {
              name: serverInfo.name,
              version: serverInfo.version ?? "unknown",
            }
          : undefined,
        instructions,
        config: this.config,
        tools,
        resources,
      };
    } catch (error) {
      this._state = {
        type: "failed",
        name: this.name,
        config: this.config,
        error: error instanceof Error ? error.message : String(error),
      };
      throw error;
    }
  }

  /**
   * Disconnect from the server
   */
  async disconnect(): Promise<void> {
    if (this.cleanup) {
      await this.cleanup();
      this.cleanup = null;
    }
    this.client = null;
    this.transport = null;

    this._state = {
      type: "disabled",
      name: this.name,
      config: this.config,
    };
  }

  /**
   * List available tools
   */
  async listTools(): Promise<MCPTool[]> {
    if (!this.client) return [];

    try {
      const result = await this.client.listTools();
      return (result.tools ?? []).map((tool) => ({
        ...tool,
        serverName: this.name,
        originalName: tool.name,
      }));
    } catch {
      return [];
    }
  }

  /**
   * List available resources
   */
  async listResources(): Promise<Array<{ uri: string; name?: string; description?: string }>> {
    if (!this.client) return [];

    try {
      const result = await this.client.listResources();
      return result.resources ?? [];
    } catch {
      return [];
    }
  }

  /**
   * Get server instructions
   */
  async getInstructions(): Promise<string | undefined> {
    if (!this.client) return undefined;

    try {
      return await this.client.getInstructions();
    } catch {
      return undefined;
    }
  }

  /**
   * Call a tool
   */
  async callTool(name: string, args: Record<string, unknown>): Promise<MCPToolResult> {
    if (!this.client || this._state.type !== "connected") {
      throw new Error("Server not connected");
    }

    const result = await this.client.callTool({
      name,
      arguments: args,
    });

    return {
      content: result.content.map((item) => {
        if (item.type === "text") {
          return { type: "text" as const, text: item.text };
        }
        if (item.type === "image") {
          return {
            type: "image" as const,
            data: item.data,
            mimeType: item.mimeType,
          };
        }
        if (item.type === "resource") {
          return {
            type: "resource" as const,
            ...item.resource,
          };
        }
        return { type: "text" as const, text: JSON.stringify(item) };
      }),
      isError: result.isError,
    };
  }

  /**
   * Read a resource
   */
  async readResource(uri: string): Promise<unknown> {
    if (!this.client || this._state.type !== "connected") {
      throw new Error("Server not connected");
    }

    const result = await this.client.readResource({ uri });
    return result.contents;
  }

  // Private methods

  private async connectStdio(config: ScopedMCPServerConfig & { type: "stdio" }) {
    if (!this.client) throw new Error("Client not initialized");

    const transport = new StdioClientTransport({
      command: config.command,
      args: config.args,
      env: config.env ? { ...process.env, ...config.env } : process.env,
      stderr: "pipe",
    });

    // Connect with timeout
    const timeout = this.options.timeout ?? DEFAULT_TIMEOUT;
    await Promise.race([
      this.client.connect(transport),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error(`Connection timeout after ${timeout}ms`)), timeout)
      ),
    ]);

    return {
      transport,
      cleanup: async () => {
        await this.client?.close();
      },
    };
  }
}

/**
 * Create an MCP server connection
 */
export async function createMCPServerConnection(
  name: string,
  config: ScopedMCPServerConfig,
  options: MCPClientOptions
): Promise<MCPServerConnection> {
  const connection = new MCPServerConnection(name, config, options);
  await connection.connect();
  return connection;
}
