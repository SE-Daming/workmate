/**
 * Tests for MCP Module
 *
 * Note: These tests verify the structure and logic but don't test actual MCP connections
 * since that requires a running MCP server.
 */

import { describe, test, expect, beforeEach } from "bun:test";
import { MCPManager } from "../manager";
import { mcpToolToWorkmateTool, convertMCPTools } from "../tools";
import type { MCPTool, ScopedMCPServerConfig } from "../types";

describe("MCPManager", () => {
  const options = {
    name: "test-client",
    version: "1.0.0",
  };

  let manager: MCPManager;

  beforeEach(() => {
    manager = new MCPManager(options);
  });

  test("should create manager", () => {
    expect(manager).toBeDefined();
    expect(manager.size()).toBe(0);
  });

  test("should get all servers", () => {
    const servers = manager.getAllServers();
    expect(servers).toHaveLength(0);
  });

  test("should get all tools", () => {
    const tools = manager.getAllTools();
    expect(tools).toHaveLength(0);
  });

  test("should emit events", () => {
    const handler = () => {};
    manager.on("server:connecting", handler);
    manager.off("server:connecting", handler);
  });

  test("should check if server is connected", () => {
    expect(manager.isConnected("nonexistent")).toBe(false);
  });

  test("should return undefined for non-existent server", () => {
    const server = manager.getServer("nonexistent");
    expect(server).toBeUndefined();
  });
});

describe("MCP Tool Conversion", () => {
  test("should convert MCP tool to Workmate tool", () => {
    const mcpTool: MCPTool = {
      name: "test_tool",
      description: "A test tool",
      inputSchema: {
        type: "object",
        properties: {
          value: { type: "string" },
        },
        required: ["value"],
      },
      serverName: "test-server",
      originalName: "test_tool",
    };

    const workmateTool = mcpToolToWorkmateTool(mcpTool);

    expect(workmateTool.name).toBe("mcp__test-server__test_tool");
    expect(workmateTool.description).toBe("A test tool");
    expect(workmateTool.options?.isReadOnly).toBe(false);
  });

  test("should handle missing description", () => {
    const mcpTool: MCPTool = {
      name: "test_tool",
      inputSchema: { type: "object" },
      serverName: "test-server",
      originalName: "test_tool",
    };

    const workmateTool = mcpToolToWorkmateTool(mcpTool);

    expect(workmateTool.description).toContain("MCP tool:");
  });

  test("should convert multiple tools", () => {
    const mcpTools: MCPTool[] = [
      {
        name: "tool1",
        description: "Tool 1",
        inputSchema: { type: "object" },
        serverName: "server1",
        originalName: "tool1",
      },
      {
        name: "tool2",
        description: "Tool 2",
        inputSchema: { type: "object" },
        serverName: "server1",
        originalName: "tool2",
      },
    ];

    const workmateTools = convertMCPTools(mcpTools);

    expect(workmateTools).toHaveLength(2);
    expect(workmateTools[0].name).toBe("mcp__server1__tool1");
    expect(workmateTools[1].name).toBe("mcp__server1__tool2");
  });

  test("should generate correct tool names", () => {
    const mcpTool: MCPTool = {
      name: "read_file",
      description: "Read a file",
      inputSchema: { type: "object" },
      serverName: "filesystem",
      originalName: "read_file",
    };

    const workmateTool = mcpToolToWorkmateTool(mcpTool);

    expect(workmateTool.name).toBe("mcp__filesystem__read_file");
  });
});

describe("MCP Types", () => {
  test("should create stdio config", () => {
    const config: ScopedMCPServerConfig = {
      type: "stdio",
      command: "node",
      args: ["server.js"],
      scope: "local",
    };

    expect(config.type).toBe("stdio");
    expect(config.command).toBe("node");
  });

  test("should create SSE config", () => {
    const config: ScopedMCPServerConfig = {
      type: "sse",
      url: "http://localhost:3000/sse",
      scope: "user",
    };

    expect(config.type).toBe("sse");
    expect(config.url).toBe("http://localhost:3000/sse");
  });

  test("should create HTTP config", () => {
    const config: ScopedMCPServerConfig = {
      type: "http",
      url: "http://localhost:3000/mcp",
      headers: { Authorization: "Bearer token" },
      scope: "project",
    };

    expect(config.type).toBe("http");
    expect(config.headers?.Authorization).toBe("Bearer token");
  });
});
