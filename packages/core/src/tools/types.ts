/**
 * Tool System Types
 *
 * Based on Claude Code's tool architecture, adapted for Workmate
 */

import { z } from "zod";

// ============================================================================
// Permission Types
// ============================================================================

export type PermissionMode = "ask" | "allow-read" | "allow-all";

export interface PermissionResult {
  behavior: "allow" | "deny" | "ask";
  reason?: string;
  updatedInput?: Record<string, unknown>;
}

export interface PermissionContext {
  mode: PermissionMode;
  allowedPaths?: string[];
  deniedPaths?: string[];
  allowedCommands?: string[];
  deniedCommands?: string[];
}

// ============================================================================
// Tool Input Schema Types
// ============================================================================

export type ToolInputSchema = z.ZodType<object>;

export interface ToolInputJSONSchema {
  type: "object";
  properties?: Record<string, unknown>;
  required?: string[];
  [key: string]: unknown;
}

// ============================================================================
// Tool Result Types
// ============================================================================

export interface ToolResult<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  metadata?: Record<string, unknown>;
}

export interface ToolProgress {
  toolUseId: string;
  type: string;
  message?: string;
  progress?: number; // 0-100
}

export type ProgressCallback = (progress: ToolProgress) => void;

// ============================================================================
// Tool Definition Types
// ============================================================================

export interface ToolOptions {
  /** Maximum size of tool result in characters */
  maxResultSizeChars?: number;
  /** Tool is enabled (default: true) */
  isEnabled?: boolean | (() => boolean);
  /** Tool is safe to run concurrently */
  isConcurrencySafe?: boolean | ((input: unknown) => boolean);
  /** Tool only reads data, doesn't modify */
  isReadOnly?: boolean | ((input: unknown) => boolean);
  /** Tool performs destructive operations */
  isDestructive?: boolean | ((input: unknown) => boolean);
  /** Tool requires user interaction */
  requiresUserInteraction?: boolean | (() => boolean);
}

export interface ToolCallContext {
  /** Working directory */
  cwd: string;
  /** Abort signal for cancellation */
  abortSignal?: AbortSignal;
  /** Permission context */
  permissionContext: PermissionContext;
  /** Progress callback */
  onProgress?: ProgressCallback;
  /** Environment variables */
  env?: Record<string, string>;
  /** Timeout in milliseconds */
  timeout?: number;
}

/**
 * Tool Definition Interface
 */
export interface ToolDefinition<
  Input extends ToolInputSchema = ToolInputSchema,
  Output = unknown,
> {
  /** Unique tool name */
  name: string;
  /** Human-readable description for the model */
  description: string;
  /** Short hint for tool search (3-10 words) */
  searchHint?: string;
  /** Aliases for the tool */
  aliases?: string[];
  /** Zod schema for input validation */
  inputSchema: Input;
  /** JSON schema alternative (for MCP tools) */
  inputJSONSchema?: ToolInputJSONSchema;
  /** Output schema (optional) */
  outputSchema?: z.ZodType<unknown>;

  /** Execute the tool */
  call(
    input: z.infer<Input>,
    context: ToolCallContext
  ): Promise<ToolResult<Output>>;

  /** Validate input before execution */
  validateInput?: (
    input: z.infer<Input>,
    context: ToolCallContext
  ) => Promise<{ valid: boolean; error?: string }>;

  /** Check permissions */
  checkPermissions?: (
    input: z.infer<Input>,
    context: ToolCallContext
  ) => Promise<PermissionResult>;

  /** Tool options */
  options?: ToolOptions;

  /** Get user-facing name */
  userFacingName?: (input: Partial<z.infer<Input>>) => string;

  /** Get activity description for UI */
  getActivityDescription?: (input: Partial<z.infer<Input>>) => string | null;

  /** Get file path if tool operates on files */
  getPath?: (input: z.infer<Input>) => string | undefined;
}

// ============================================================================
// Tool Registry Types
// ============================================================================

export interface ToolRegistry {
  register(tool: ToolDefinition): void;
  unregister(name: string): boolean;
  get(name: string): ToolDefinition | undefined;
  getAll(): ToolDefinition[];
  getByNames(names: string[]): ToolDefinition[];
  filter(predicate: (tool: ToolDefinition) => boolean): ToolDefinition[];
}

// ============================================================================
// Tool Execution Types
// ============================================================================

export interface ToolExecutionResult {
  toolName: string;
  toolUseId: string;
  success: boolean;
  result?: unknown;
  error?: string;
  duration: number;
  permissionChecked: boolean;
}

export interface ToolExecutionOptions {
  /** Timeout in milliseconds */
  timeout?: number;
  /** Skip permission check */
  skipPermissionCheck?: boolean;
  /** Abort signal */
  abortSignal?: AbortSignal;
}

// ============================================================================
// Tool Use Block Types (for API communication)
// ============================================================================

export interface ToolUseBlock {
  type: "tool_use";
  id: string;
  name: string;
  input: Record<string, unknown>;
}

export interface ToolResultBlock {
  type: "tool_result";
  tool_use_id: string;
  content: string;
  is_error?: boolean;
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Check if a tool matches the given name (primary name or alias)
 */
export function toolMatchesName(
  tool: { name: string; aliases?: string[] },
  name: string
): boolean {
  return tool.name === name || (tool.aliases?.includes(name) ?? false);
}

/**
 * Find a tool by name or alias from a list
 */
export function findToolByName(
  tools: ToolDefinition[],
  name: string
): ToolDefinition | undefined {
  return tools.find((t) => toolMatchesName(t, name));
}

/**
 * Generate a unique tool use ID
 */
export function generateToolUseId(): string {
  return `toolu_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

/**
 * Convert Zod schema to JSON Schema
 */
export function zodToJsonSchema(schema: z.ZodType): ToolInputJSONSchema {
  // Simple conversion for basic schemas
  if (schema instanceof z.ZodObject) {
    const properties: Record<string, unknown> = {};
    const required: string[] = [];

    for (const [key, value] of Object.entries(schema.shape)) {
      properties[key] = zodTypeToJsonSchema(value as z.ZodType);
      // Check if field is optional
      if (!(value instanceof z.ZodOptional)) {
        required.push(key);
      }
    }

    return {
      type: "object",
      properties,
      required: required.length > 0 ? required : undefined,
    };
  }

  return { type: "object" };
}

function zodTypeToJsonSchema(zodType: z.ZodType): Record<string, unknown> {
  if (zodType instanceof z.ZodString) {
    return { type: "string" };
  }
  if (zodType instanceof z.ZodNumber) {
    return { type: "number" };
  }
  if (zodType instanceof z.ZodBoolean) {
    return { type: "boolean" };
  }
  if (zodType instanceof z.ZodArray) {
    return { type: "array", items: zodTypeToJsonSchema(zodType.element) };
  }
  if (zodType instanceof z.ZodObject) {
    return zodToJsonSchema(zodType);
  }
  if (zodType instanceof z.ZodOptional) {
    return zodTypeToJsonSchema(zodType.unwrap());
  }
  if (zodType instanceof z.ZodDefault) {
    return { ...zodTypeToJsonSchema(zodType.removeDefault()), default: zodType._def.defaultValue() };
  }
  if (zodType instanceof z.ZodEnum) {
    return { type: "string", enum: zodType.options };
  }
  if (zodType instanceof z.ZodLiteral) {
    return { type: typeof zodType.value, const: zodType.value };
  }

  return { type: "object" };
}
