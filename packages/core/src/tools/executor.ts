/**
 * Tool Executor
 *
 * Executes tools with permission checking and error handling
 */

import type {
  ToolDefinition,
  ToolExecutionResult,
  ToolExecutionOptions,
  ToolCallContext,
  ToolResult,
  PermissionResult,
  ToolUseBlock,
  ToolResultBlock,
} from "./types";
import { findToolByName, generateToolUseId } from "./types";
import { getToolRegistry } from "./registry";

// ============================================================================
// Permission Checking
// ============================================================================

/**
 * Default permission checker
 */
async function checkDefaultPermission(
  tool: ToolDefinition,
  input: unknown,
  context: ToolCallContext
): Promise<PermissionResult> {
  // If tool has custom permission checker, use it
  if (tool.checkPermissions) {
    return tool.checkPermissions(input as Parameters<typeof tool.call>[0], context);
  }

  // Check based on permission mode
  const { permissionContext } = context;

  // Allow all mode
  if (permissionContext.mode === "allow-all") {
    return { behavior: "allow" };
  }

  // Allow read mode
  if (permissionContext.mode === "allow-read") {
    const isReadOnly = typeof tool.options?.isReadOnly === "function"
      ? tool.options.isReadOnly(input)
      : tool.options?.isReadOnly ?? false;

    if (isReadOnly) {
      return { behavior: "allow" };
    }
    return { behavior: "ask", reason: "Tool modifies data but permission mode is read-only" };
  }

  // Ask mode - always ask
  return { behavior: "ask" };
}

// ============================================================================
// Tool Executor
// ============================================================================

/**
 * Execute a tool with proper error handling and permission checking
 */
export async function executeTool(
  toolName: string,
  input: Record<string, unknown>,
  context: ToolCallContext,
  options: ToolExecutionOptions = {}
): Promise<ToolExecutionResult> {
  const startTime = Date.now();
  const toolUseId = generateToolUseId();
  let permissionChecked = false;

  try {
    // Find the tool
    const tool = findToolByName(getToolRegistry().getAll(), toolName);
    if (!tool) {
      return {
        toolName,
        toolUseId,
        success: false,
        error: `Unknown tool: ${toolName}`,
        duration: Date.now() - startTime,
        permissionChecked: false,
      };
    }

    // Check if tool is enabled
    const isEnabled = typeof tool.options?.isEnabled === "function"
      ? tool.options.isEnabled()
      : tool.options?.isEnabled ?? true;

    if (!isEnabled) {
      return {
        toolName,
        toolUseId,
        success: false,
        error: `Tool ${toolName} is disabled`,
        duration: Date.now() - startTime,
        permissionChecked: false,
      };
    }

    // Validate input
    if (tool.validateInput) {
      const validation = await tool.validateInput(input as Parameters<typeof tool.call>[0], context);
      if (!validation.valid) {
        return {
          toolName,
          toolUseId,
          success: false,
          error: validation.error ?? "Input validation failed",
          duration: Date.now() - startTime,
          permissionChecked: false,
        };
      }
    } else {
      // Use Zod schema validation
      const parseResult = tool.inputSchema.safeParse(input);
      if (!parseResult.success) {
        return {
          toolName,
          toolUseId,
          success: false,
          error: `Invalid input: ${parseResult.error.message}`,
          duration: Date.now() - startTime,
          permissionChecked: false,
        };
      }
    }

    // Check permissions
    if (!options.skipPermissionCheck) {
      const permission = await checkDefaultPermission(tool, input, context);
      permissionChecked = true;

      if (permission.behavior === "deny") {
        return {
          toolName,
          toolUseId,
          success: false,
          error: permission.reason ?? "Permission denied",
          duration: Date.now() - startTime,
          permissionChecked,
        };
      }

      if (permission.behavior === "ask") {
        // TODO: In a real implementation, this would trigger a UI prompt
        // For now, we'll allow execution but log that permission was asked
        console.log(`[ToolExecutor] Permission asked for ${toolName}: ${permission.reason}`);
        // Allow execution for now - later we can add a UI confirmation dialog
      }

      // Use updated input if provided
      if (permission.updatedInput) {
        input = permission.updatedInput;
      }
    }

    // Execute with timeout
    const timeout = options.timeout ?? context.timeout ?? 60000;
    const result = await executeWithTimeout(
      tool.call(input as Parameters<typeof tool.call>[0], context),
      timeout,
      options.abortSignal ?? context.abortSignal
    );

    return {
      toolName,
      toolUseId,
      success: result.success,
      result: result.data,
      error: result.error,
      duration: Date.now() - startTime,
      permissionChecked,
    };
  } catch (error) {
    return {
      toolName,
      toolUseId,
      success: false,
      error: error instanceof Error ? error.message : String(error),
      duration: Date.now() - startTime,
      permissionChecked,
    };
  }
}

/**
 * Execute multiple tools in parallel
 */
export async function executeToolsParallel(
  toolCalls: Array<{ name: string; input: Record<string, unknown> }>,
  context: ToolCallContext,
  options: ToolExecutionOptions = {}
): Promise<ToolExecutionResult[]> {
  const promises = toolCalls.map((call) =>
    executeTool(call.name, call.input, context, options)
  );

  return Promise.all(promises);
}

/**
 * Convert execution result to API tool result block
 */
export function resultToToolResultBlock(result: ToolExecutionResult): ToolResultBlock {
  return {
    type: "tool_result",
    tool_use_id: result.toolUseId,
    content: result.success
      ? typeof result.result === "string"
        ? result.result
        : JSON.stringify(result.result, null, 2)
      : result.error ?? "Tool execution failed",
    is_error: result.success ? undefined : true,
  };
}

/**
 * Convert tool definitions to API tool schemas
 */
export function toolsToApiSchemas(tools: ToolDefinition[]): Array<{
  name: string;
  description: string;
  input_schema: Record<string, unknown>;
}> {
  return tools.map((tool) => {
    // Generate schema from Zod schema if JSON schema not provided
    let inputSchema: Record<string, unknown>;

    if (tool.inputJSONSchema) {
      inputSchema = tool.inputJSONSchema;
    } else {
      // Check if inputSchema is a ZodObject
      const schema = tool.inputSchema;
      if (schema && typeof schema === 'object' && '_def' in schema && 'shape' in schema) {
        inputSchema = {
          type: "object",
          ...zodSchemaToProperties(schema as z.ZodObject<z.ZodRawShape>),
        };
      } else {
        inputSchema = { type: "object", properties: {} };
      }
    }

    return {
      name: tool.name,
      description: tool.description,
      input_schema: inputSchema,
    };
  });
}

// ============================================================================
// Helpers
// ============================================================================

import { z } from "zod";

/**
 * Execute a promise with timeout
 */
async function executeWithTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  abortSignal?: AbortSignal
): Promise<T> {
  return new Promise((resolve, reject) => {
    const timeoutId = setTimeout(() => {
      reject(new Error(`Tool execution timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    const abortHandler = () => {
      clearTimeout(timeoutId);
      reject(new Error("Tool execution was aborted"));
    };

    abortSignal?.addEventListener("abort", abortHandler);

    promise
      .then((result) => {
        clearTimeout(timeoutId);
        abortSignal?.removeEventListener("abort", abortHandler);
        resolve(result);
      })
      .catch((error) => {
        clearTimeout(timeoutId);
        abortSignal?.removeEventListener("abort", abortHandler);
        reject(error);
      });
  });
}

/**
 * Convert Zod object schema to properties object
 */
function zodSchemaToProperties(schema: z.ZodObject<z.ZodRawShape>): Record<string, unknown> {
  const properties: Record<string, unknown> = {};
  const required: string[] = [];

  for (const [key, value] of Object.entries(schema.shape)) {
    properties[key] = zodTypeToProperties(value as z.ZodType);
    if (!(value instanceof z.ZodOptional)) {
      required.push(key);
    }
  }

  return { properties, required: required.length > 0 ? required : undefined };
}

/**
 * Convert Zod type to JSON schema properties
 */
function zodTypeToProperties(zodType: z.ZodType): Record<string, unknown> {
  if (zodType instanceof z.ZodString) {
    const schema: Record<string, unknown> = { type: "string" };
    if (zodType._def.checks) {
      for (const check of zodType._def.checks) {
        if (check.kind === "min") {
          schema.minLength = check.value;
        } else if (check.kind === "max") {
          schema.maxLength = check.value;
        }
      }
    }
    return schema;
  }
  if (zodType instanceof z.ZodNumber) {
    const schema: Record<string, unknown> = { type: "number" };
    if (zodType._def.checks) {
      for (const check of zodType._def.checks) {
        if (check.kind === "min") {
          schema.minimum = check.value;
        } else if (check.kind === "max") {
          schema.maximum = check.value;
        }
      }
    }
    return schema;
  }
  if (zodType instanceof z.ZodBoolean) {
    return { type: "boolean" };
  }
  if (zodType instanceof z.ZodArray) {
    return { type: "array", items: zodTypeToProperties(zodType.element) };
  }
  if (zodType instanceof z.ZodObject) {
    return { type: "object", ...zodSchemaToProperties(zodType) };
  }
  if (zodType instanceof z.ZodOptional) {
    return zodTypeToProperties(zodType.unwrap());
  }
  if (zodType instanceof z.ZodDefault) {
    return { ...zodTypeToProperties(zodType.removeDefault()), default: zodType._def.defaultValue() };
  }
  if (zodType instanceof z.ZodEnum) {
    return { type: "string", enum: zodType.options };
  }
  if (zodType instanceof z.ZodLiteral) {
    return { type: typeof zodType.value, const: zodType.value };
  }
  if (zodType instanceof z.ZodUnion) {
    return { oneOf: zodType.options.map(zodTypeToProperties) };
  }
  if (zodType instanceof z.ZodRecord) {
    return { type: "object", additionalProperties: zodTypeToProperties(zodType.valueSchema) };
  }

  return { type: "object" };
}
