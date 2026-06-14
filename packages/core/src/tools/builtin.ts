/**
 * Built-in Tools for Workmate
 *
 * Implements core tools: FileRead, FileWrite, Bash
 */

import { z } from "zod";
import { defineTool, registerTool } from "./registry";
import type { ToolCallContext, ToolResult } from "./types";
import { readFile, writeFile, access, stat } from "node:fs/promises";
import { spawn } from "node:child_process";
import { basename, dirname, join, resolve } from "node:path";
import { constants } from "node:fs";

// ============================================================================
// File Read Tool
// ============================================================================

const FileReadInputSchema = z.object({
  file_path: z.string().describe("The absolute path to the file to read"),
  offset: z.number().optional().describe("Line number to start reading from (1-based)"),
  limit: z.number().optional().describe("Number of lines to read"),
});

type FileReadInput = z.infer<typeof FileReadInputSchema>;

async function readFileTool(
  input: FileReadInput,
  context: ToolCallContext
): Promise<ToolResult<{ content: string; lineCount: number; path: string }>> {
  const filePath = resolve(input.file_path);

  // Check if file exists
  try {
    await access(filePath, constants.R_OK);
  } catch {
    return {
      success: false,
      error: `File not found or not readable: ${filePath}`,
    };
  }

  // Get file stats
  const stats = await stat(filePath);
  if (stats.isDirectory()) {
    return {
      success: false,
      error: `Path is a directory, not a file: ${filePath}`,
    };
  }

  // Read file content
  const content = await readFile(filePath, "utf-8");
  const lines = content.split("\n");

  // Apply offset and limit
  const offset = (input.offset ?? 1) - 1; // Convert to 0-based
  const limit = input.limit ?? lines.length;
  const selectedLines = lines.slice(offset, offset + limit);

  // Add line numbers
  const numberedContent = selectedLines
    .map((line, i) => `${offset + i + 1}\t${line}`)
    .join("\n");

  return {
    success: true,
    data: {
      content: numberedContent,
      lineCount: selectedLines.length,
      path: filePath,
    },
  };
}

export const FileReadTool = defineTool({
  name: "Read",
  description:
    "Reads a file from the local filesystem. Returns file content with line numbers.",
  inputSchema: FileReadInputSchema,
  call: readFileTool,
  options: {
    isReadOnly: true,
    isConcurrencySafe: true,
    maxResultSizeChars: 100000,
  },
  userFacingName: (input) => `Read ${basename(input.file_path ?? "file")}`,
  getActivityDescription: (input) => `Reading ${basename(input.file_path ?? "file")}`,
  getPath: (input) => input.file_path,
  searchHint: "Read file contents with line numbers",
});

// ============================================================================
// File Write Tool
// ============================================================================

const FileWriteInputSchema = z.object({
  file_path: z.string().describe("The absolute path to write the file to"),
  content: z.string().describe("The content to write to the file"),
});

type FileWriteInput = z.infer<typeof FileWriteInputSchema>;

async function writeFileTool(
  input: FileWriteInput,
  context: ToolCallContext
): Promise<ToolResult<{ path: string; bytesWritten: number }>> {
  const filePath = resolve(input.file_path);

  // Ensure directory exists
  const dir = dirname(filePath);
  try {
    await access(dir, constants.W_OK);
  } catch {
    // Try to create directory
    const { mkdir } = await import("node:fs/promises");
    await mkdir(dir, { recursive: true });
  }

  // Write file
  await writeFile(filePath, input.content, "utf-8");

  return {
    success: true,
    data: {
      path: filePath,
      bytesWritten: Buffer.byteLength(input.content, "utf-8"),
    },
  };
}

export const FileWriteTool = defineTool({
  name: "Write",
  description: "Writes content to a file on the local filesystem. Creates the file if it doesn't exist.",
  inputSchema: FileWriteInputSchema,
  call: writeFileTool,
  options: {
    isReadOnly: false,
    isDestructive: true,
    isConcurrencySafe: false,
    maxResultSizeChars: 1000,
  },
  userFacingName: (input) => `Write ${basename(input.file_path ?? "file")}`,
  getActivityDescription: (input) => `Writing to ${basename(input.file_path ?? "file")}`,
  getPath: (input) => input.file_path,
  searchHint: "Create or overwrite file with content",
});

// ============================================================================
// File Edit Tool
// ============================================================================

const FileEditInputSchema = z.object({
  file_path: z.string().describe("The absolute path to the file to edit"),
  old_string: z.string().describe("The text to find and replace"),
  new_string: z.string().describe("The text to replace with"),
  replace_all: z.boolean().optional().describe("Replace all occurrences"),
});

type FileEditInput = z.infer<typeof FileEditInputSchema>;

async function editFileTool(
  input: FileEditInput,
  context: ToolCallContext
): Promise<ToolResult<{ path: string; replacements: number }>> {
  const filePath = resolve(input.file_path);

  // Read current content
  let content: string;
  try {
    content = await readFile(filePath, "utf-8");
  } catch {
    return {
      success: false,
      error: `File not found: ${filePath}`,
    };
  }

  // Check if old_string exists
  if (!content.includes(input.old_string)) {
    return {
      success: false,
      error: `Text not found in file: "${input.old_string.slice(0, 50)}..."`,
    };
  }

  // Replace
  let replacements = 0;
  if (input.replace_all) {
    const matches = content.split(input.old_string).length - 1;
    replacements = matches;
    content = content.split(input.old_string).join(input.new_string);
  } else {
    // Check for multiple occurrences
    const matches = content.split(input.old_string).length - 1;
    if (matches > 1) {
      return {
        success: false,
        error: `Found ${matches} occurrences. Use replace_all to replace all, or provide more context to make the match unique.`,
      };
    }
    replacements = 1;
    content = content.replace(input.old_string, input.new_string);
  }

  // Write back
  await writeFile(filePath, content, "utf-8");

  return {
    success: true,
    data: {
      path: filePath,
      replacements,
    },
  };
}

export const FileEditTool = defineTool({
  name: "Edit",
  description:
    "Performs exact string replacement in a file. Use this to edit existing files by finding and replacing text.",
  inputSchema: FileEditInputSchema,
  call: editFileTool,
  options: {
    isReadOnly: false,
    isDestructive: true,
    isConcurrencySafe: false,
    maxResultSizeChars: 1000,
  },
  userFacingName: (input) => `Edit ${basename(input.file_path ?? "file")}`,
  getActivityDescription: (input) => `Editing ${basename(input.file_path ?? "file")}`,
  getPath: (input) => input.file_path,
  searchHint: "Find and replace text in file",
});

// ============================================================================
// Bash Tool
// ============================================================================

const BashInputSchema = z.object({
  command: z.string().describe("The bash command to execute"),
  timeout: z.number().optional().describe("Timeout in milliseconds (default: 60000)"),
});

type BashInput = z.infer<typeof BashInputSchema>;

async function bashTool(
  input: BashInput,
  context: ToolCallContext
): Promise<ToolResult<{ stdout: string; stderr: string; exitCode: number }>> {
  const timeout = input.timeout ?? context.timeout ?? 60000;
  const cwd = context.cwd ?? process.cwd();

  return new Promise((resolve) => {
    const proc = spawn(input.command, [], {
      cwd,
      shell: true,
      env: { ...process.env, ...context.env },
      timeout,
    });

    let stdout = "";
    let stderr = "";

    proc.stdout.on("data", (data) => {
      stdout += data.toString();
    });

    proc.stderr.on("data", (data) => {
      stderr += data.toString();
    });

    proc.on("close", (code) => {
      resolve({
        success: code === 0,
        data: {
          stdout: stdout.slice(0, 50000), // Limit output size
          stderr: stderr.slice(0, 10000),
          exitCode: code ?? 1,
        },
        error: code !== 0 ? `Command exited with code ${code}` : undefined,
      });
    });

    proc.on("error", (error) => {
      resolve({
        success: false,
        error: error.message,
        data: {
          stdout,
          stderr,
          exitCode: 1,
        },
      });
    });

    // Handle abort signal
    context.abortSignal?.addEventListener("abort", () => {
      proc.kill();
      resolve({
        success: false,
        error: "Command was aborted",
        data: { stdout, stderr, exitCode: 137 },
      });
    });
  });
}

export const BashTool = defineTool({
  name: "Bash",
  description:
    "Executes a bash command in a persistent shell session. Use for system operations, running scripts, etc.",
  inputSchema: BashInputSchema,
  call: bashTool,
  options: {
    isReadOnly: false,
    isDestructive: false,
    isConcurrencySafe: false,
    maxResultSizeChars: 60000,
  },
  userFacingName: (input) => `Bash: ${input.command?.slice(0, 30) ?? "command"}...`,
  getActivityDescription: (input) => `Running: ${input.command?.slice(0, 50) ?? "command"}`,
  searchHint: "Execute shell commands and scripts",
});

// ============================================================================
// Glob Tool
// ============================================================================

const GlobInputSchema = z.object({
  pattern: z.string().describe("The glob pattern to match files"),
  path: z.string().optional().describe("The directory to search in (default: cwd)"),
});

type GlobInput = z.infer<typeof GlobInputSchema>;

async function globTool(
  input: GlobInput,
  context: ToolCallContext
): Promise<ToolResult<{ files: string[]; count: number }>> {
  const { glob } = await import("node:fs/promises");
  const searchPath = input.path ?? context.cwd ?? process.cwd();

  try {
    const files: string[] = [];
    for await (const file of glob(input.pattern, { cwd: searchPath })) {
      files.push(file);
      if (files.length >= 1000) break; // Limit results
    }

    return {
      success: true,
      data: {
        files,
        count: files.length,
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

export const GlobTool = defineTool({
  name: "Glob",
  description:
    "Fast file pattern matching tool. Works with any file pattern supported by Node.js glob.",
  inputSchema: GlobInputSchema,
  call: globTool,
  options: {
    isReadOnly: true,
    isConcurrencySafe: true,
    maxResultSizeChars: 50000,
  },
  userFacingName: (input) => `Glob: ${input.pattern}`,
  getActivityDescription: (input) => `Searching for ${input.pattern}`,
  searchHint: "Find files matching glob pattern",
});

// ============================================================================
// Register All Built-in Tools
// ============================================================================

export function registerBuiltinTools(): void {
  registerTool(FileReadTool);
  registerTool(FileWriteTool);
  registerTool(FileEditTool);
  registerTool(BashTool);
  registerTool(GlobTool);
}

// Re-export tools
export { FileReadInputSchema, FileWriteInputSchema, FileEditInputSchema, BashInputSchema, GlobInputSchema };
