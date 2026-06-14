/**
 * Tests for Tool System
 */

import { describe, test, expect, beforeEach, afterEach } from "bun:test";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mkdirSync, rmSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import {
  ToolRegistryImpl,
  registerTool,
  getTool,
  getAllTools,
  defineTool,
} from "../registry";
import { executeTool, toolsToApiSchemas } from "../executor";
import {
  FileReadTool,
  FileWriteTool,
  FileEditTool,
  BashTool,
  GlobTool,
  registerBuiltinTools,
} from "../builtin";
import { toolMatchesName, findToolByName, generateToolUseId } from "../types";
import type { ToolCallContext, PermissionContext } from "../types";
import { z } from "zod";

describe("ToolRegistry", () => {
  let registry: ToolRegistryImpl;

  beforeEach(() => {
    registry = new ToolRegistryImpl();
  });

  test("should register a tool", () => {
    registry.register(FileReadTool);
    expect(registry.has("Read")).toBe(true);
  });

  test("should get a tool by name", () => {
    registry.register(FileReadTool);
    const tool = registry.get("Read");
    expect(tool).toBeDefined();
    expect(tool?.name).toBe("Read");
  });

  test("should return undefined for non-existent tool", () => {
    const tool = registry.get("NonExistent");
    expect(tool).toBeUndefined();
  });

  test("should get all tools", () => {
    registry.register(FileReadTool);
    registry.register(FileWriteTool);
    const tools = registry.getAll();
    expect(tools).toHaveLength(2);
  });

  test("should unregister a tool", () => {
    registry.register(FileReadTool);
    expect(registry.has("Read")).toBe(true);
    registry.unregister("Read");
    expect(registry.has("Read")).toBe(false);
  });

  test("should handle aliases", () => {
    const toolWithAlias = defineTool({
      name: "TestTool",
      description: "Test",
      inputSchema: z.object({ value: z.string() }),
      call: async () => ({ success: true, data: null }),
      aliases: ["tt", "test"],
    });

    registry.register(toolWithAlias);
    expect(registry.get("TestTool")).toBeDefined();
    expect(registry.get("tt")).toBeDefined();
    expect(registry.get("test")).toBeDefined();
    expect(registry.get("tt")?.name).toBe("TestTool");
  });

  test("should filter tools", () => {
    registry.register(FileReadTool);
    registry.register(FileWriteTool);

    const readOnlyTools = registry.filter((t) => t.options?.isReadOnly === true);
    expect(readOnlyTools).toHaveLength(1);
    expect(readOnlyTools[0].name).toBe("Read");
  });
});

describe("Tool Helpers", () => {
  test("toolMatchesName should match name", () => {
    expect(toolMatchesName({ name: "Read" }, "Read")).toBe(true);
    expect(toolMatchesName({ name: "Read" }, "Write")).toBe(false);
  });

  test("toolMatchesName should match aliases", () => {
    expect(toolMatchesName({ name: "Read", aliases: ["R"] }, "R")).toBe(true);
    expect(toolMatchesName({ name: "Read", aliases: ["R"] }, "W")).toBe(false);
  });

  test("findToolByName should find tool", () => {
    const tools = [FileReadTool, FileWriteTool];
    expect(findToolByName(tools, "Read")).toBe(FileReadTool);
    expect(findToolByName(tools, "Write")).toBe(FileWriteTool);
    expect(findToolByName(tools, "NonExistent")).toBeUndefined();
  });

  test("generateToolUseId should generate unique IDs", () => {
    const id1 = generateToolUseId();
    const id2 = generateToolUseId();
    expect(id1).not.toBe(id2);
    expect(id1.startsWith("toolu_")).toBe(true);
  });
});

describe("Built-in Tools", () => {
  let testDir: string;
  let context: ToolCallContext;
  const permissionContext: PermissionContext = {
    mode: "allow-all",
  };

  beforeEach(() => {
    testDir = join(tmpdir(), `workmate-tools-test-${Date.now()}`);
    mkdirSync(testDir, { recursive: true });
    context = {
      cwd: testDir,
      permissionContext,
    };
  });

  afterEach(() => {
    if (existsSync(testDir)) {
      rmSync(testDir, { recursive: true, force: true });
    }
  });

  describe("FileReadTool", () => {
    test("should read a file", async () => {
      const filePath = join(testDir, "test.txt");
      writeFileSync(filePath, "Hello, World!");

      const result = await FileReadTool.call({ file_path: filePath }, context);
      expect(result.success).toBe(true);
      expect(result.data?.content).toContain("Hello, World!");
    });

    test("should return error for non-existent file", async () => {
      const result = await FileReadTool.call(
        { file_path: join(testDir, "nonexistent.txt") },
        context
      );
      expect(result.success).toBe(false);
      expect(result.error).toContain("not found");
    });

    test("should respect offset and limit", async () => {
      const filePath = join(testDir, "lines.txt");
      writeFileSync(filePath, "line1\nline2\nline3\nline4\nline5");

      const result = await FileReadTool.call(
        { file_path: filePath, offset: 2, limit: 2 },
        context
      );
      expect(result.success).toBe(true);
      expect(result.data?.lineCount).toBe(2);
    });
  });

  describe("FileWriteTool", () => {
    test("should write a file", async () => {
      const filePath = join(testDir, "output.txt");
      const result = await FileWriteTool.call(
        { file_path: filePath, content: "Hello, World!" },
        context
      );

      expect(result.success).toBe(true);
      expect(existsSync(filePath)).toBe(true);
      expect(readFileSync(filePath, "utf-8")).toBe("Hello, World!");
    });

    test("should create parent directories", async () => {
      const filePath = join(testDir, "subdir", "nested", "file.txt");
      const result = await FileWriteTool.call(
        { file_path: filePath, content: "Nested content" },
        context
      );

      expect(result.success).toBe(true);
      expect(existsSync(filePath)).toBe(true);
    });
  });

  describe("FileEditTool", () => {
    test("should edit a file", async () => {
      const filePath = join(testDir, "edit.txt");
      writeFileSync(filePath, "Hello, World!");

      const result = await FileEditTool.call(
        { file_path: filePath, old_string: "World", new_string: "Workmate" },
        context
      );

      expect(result.success).toBe(true);
      expect(result.data?.replacements).toBe(1);
      expect(readFileSync(filePath, "utf-8")).toBe("Hello, Workmate!");
    });

    test("should fail if text not found", async () => {
      const filePath = join(testDir, "edit.txt");
      writeFileSync(filePath, "Hello, World!");

      const result = await FileEditTool.call(
        { file_path: filePath, old_string: "NonExistent", new_string: "New" },
        context
      );

      expect(result.success).toBe(false);
      expect(result.error).toContain("not found");
    });

    test("should warn on multiple matches", async () => {
      const filePath = join(testDir, "multi.txt");
      writeFileSync(filePath, "foo foo foo");

      const result = await FileEditTool.call(
        { file_path: filePath, old_string: "foo", new_string: "bar" },
        context
      );

      expect(result.success).toBe(false);
      expect(result.error).toContain("3 occurrences");
    });

    test("should replace all with replace_all flag", async () => {
      const filePath = join(testDir, "multi.txt");
      writeFileSync(filePath, "foo foo foo");

      const result = await FileEditTool.call(
        { file_path: filePath, old_string: "foo", new_string: "bar", replace_all: true },
        context
      );

      expect(result.success).toBe(true);
      expect(result.data?.replacements).toBe(3);
      expect(readFileSync(filePath, "utf-8")).toBe("bar bar bar");
    });
  });

  describe("BashTool", () => {
    test("should execute a command", async () => {
      const result = await BashTool.call({ command: "echo hello" }, context);
      expect(result.success).toBe(true);
      expect(result.data?.stdout.trim()).toBe("hello");
    });

    test("should handle command failure", async () => {
      const result = await BashTool.call(
        { command: "exit 1" },
        context
      );
      expect(result.success).toBe(false);
      expect(result.data?.exitCode).toBe(1);
    });

    test("should use cwd", async () => {
      const result = await BashTool.call(
        { command: "cd" },
        { ...context, cwd: testDir }
      );
      expect(result.success).toBe(true);
      // Normalize paths for comparison
      const resultPath = result.data?.stdout.trim().replace(/\\/g, '/');
      const expectedPath = testDir.replace(/\\/g, '/');
      expect(resultPath).toBe(expectedPath);
    });
  });

  describe("GlobTool", () => {
    test("should find files matching pattern", async () => {
      writeFileSync(join(testDir, "file1.txt"), "");
      writeFileSync(join(testDir, "file2.txt"), "");
      writeFileSync(join(testDir, "file3.js"), "");

      const result = await GlobTool.call({ pattern: "*.txt" }, context);
      expect(result.success).toBe(true);
      expect(result.data?.count).toBe(2);
    });

    test("should support nested patterns", async () => {
      mkdirSync(join(testDir, "src"), { recursive: true });
      writeFileSync(join(testDir, "src", "index.ts"), "");
      writeFileSync(join(testDir, "src", "utils.ts"), "");

      const result = await GlobTool.call({ pattern: "**/*.ts" }, context);
      expect(result.success).toBe(true);
      expect(result.data?.count).toBe(2);
    });
  });
});

describe("Tool Executor", () => {
  let testDir: string;
  let context: ToolCallContext;
  const permissionContext: PermissionContext = {
    mode: "allow-all",
  };

  beforeEach(() => {
    testDir = join(tmpdir(), `workmate-exec-test-${Date.now()}`);
    mkdirSync(testDir, { recursive: true });
    context = {
      cwd: testDir,
      permissionContext,
    };
    registerBuiltinTools();
  });

  afterEach(() => {
    if (existsSync(testDir)) {
      rmSync(testDir, { recursive: true, force: true });
    }
  });

  test("should execute a tool by name", async () => {
    const filePath = join(testDir, "test.txt");
    writeFileSync(filePath, "Content");

    const result = await executeTool("Read", { file_path: filePath }, context);
    expect(result.success).toBe(true);
    expect(result.toolName).toBe("Read");
  });

  test("should return error for unknown tool", async () => {
    const result = await executeTool("UnknownTool", {}, context);
    expect(result.success).toBe(false);
    expect(result.error).toContain("Unknown tool");
  });

  test("should validate input schema", async () => {
    const result = await executeTool("Read", {}, context); // Missing file_path
    expect(result.success).toBe(false);
    expect(result.error).toContain("Invalid input");
  });

  test("should convert tools to API schemas", () => {
    const tools = [FileReadTool, FileWriteTool];
    const schemas = toolsToApiSchemas(tools);

    expect(schemas).toHaveLength(2);
    expect(schemas[0].name).toBe("Read");
    expect(schemas[0].input_schema.type).toBe("object");
    expect(schemas[1].name).toBe("Write");
  });
});

describe("defineTool", () => {
  test("should create tool with defaults", () => {
    const tool = defineTool({
      name: "TestTool",
      description: "Test",
      inputSchema: z.object({ value: z.string() }),
      call: async () => ({ success: true, data: null }),
    });

    expect(tool.name).toBe("TestTool");
    expect(tool.options?.isEnabled).toBe(true);
    expect(tool.options?.isReadOnly).toBe(false);
    expect(tool.options?.maxResultSizeChars).toBe(50000);
  });

  test("should merge provided options", () => {
    const tool = defineTool({
      name: "TestTool",
      description: "Test",
      inputSchema: z.object({ value: z.string() }),
      call: async () => ({ success: true, data: null }),
      options: {
        isReadOnly: true,
        maxResultSizeChars: 100000,
      },
    });

    expect(tool.options?.isReadOnly).toBe(true);
    expect(tool.options?.maxResultSizeChars).toBe(100000);
  });
});
