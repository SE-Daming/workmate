/**
 * Tool Registry
 *
 * Manages registration and lookup of tools
 */

import type {
  ToolDefinition,
  ToolRegistry as IToolRegistry,
  ToolInputJSONSchema,
} from "./types";

/**
 * In-memory tool registry
 */
export class ToolRegistryImpl implements IToolRegistry {
  private tools: Map<string, ToolDefinition> = new Map();

  /**
   * Register a tool
   */
  register(tool: ToolDefinition): void {
    if (this.tools.has(tool.name)) {
      console.warn(`[ToolRegistry] Tool "${tool.name}" is already registered, overwriting`);
    }
    this.tools.set(tool.name, tool);

    // Register aliases
    if (tool.aliases) {
      for (const alias of tool.aliases) {
        if (this.tools.has(alias) && this.tools.get(alias)?.name !== tool.name) {
          console.warn(
            `[ToolRegistry] Alias "${alias}" is already registered by another tool, overwriting`
          );
        }
        this.tools.set(alias, tool);
      }
    }
  }

  /**
   * Unregister a tool by name
   */
  unregister(name: string): boolean {
    const tool = this.tools.get(name);
    if (!tool) {
      return false;
    }

    // Remove the tool and its aliases
    this.tools.delete(tool.name);
    if (tool.aliases) {
      for (const alias of tool.aliases) {
        if (this.tools.get(alias)?.name === tool.name) {
          this.tools.delete(alias);
        }
      }
    }

    return true;
  }

  /**
   * Get a tool by name or alias
   */
  get(name: string): ToolDefinition | undefined {
    return this.tools.get(name);
  }

  /**
   * Get all registered tools (unique by name)
   */
  getAll(): ToolDefinition[] {
    const seen = new Set<string>();
    const tools: ToolDefinition[] = [];

    for (const tool of this.tools.values()) {
      if (!seen.has(tool.name)) {
        seen.add(tool.name);
        tools.push(tool);
      }
    }

    return tools;
  }

  /**
   * Get tools by names
   */
  getByNames(names: string[]): ToolDefinition[] {
    return names
      .map((name) => this.get(name))
      .filter((t): t is ToolDefinition => t !== undefined);
  }

  /**
   * Filter tools by predicate
   */
  filter(predicate: (tool: ToolDefinition) => boolean): ToolDefinition[] {
    return this.getAll().filter(predicate);
  }

  /**
   * Check if a tool is registered
   */
  has(name: string): boolean {
    return this.tools.has(name);
  }

  /**
   * Get number of unique tools
   */
  size(): number {
    return this.getAll().length;
  }

  /**
   * Clear all tools
   */
  clear(): void {
    this.tools.clear();
  }
}

// ============================================================================
// Global Registry Instance
// ============================================================================

let globalRegistry: ToolRegistryImpl | null = null;

/**
 * Get the global tool registry
 */
export function getToolRegistry(): ToolRegistryImpl {
  if (!globalRegistry) {
    globalRegistry = new ToolRegistryImpl();
  }
  return globalRegistry;
}

/**
 * Register a tool with the global registry
 */
export function registerTool(tool: ToolDefinition): void {
  getToolRegistry().register(tool);
}

/**
 * Get a tool from the global registry
 */
export function getTool(name: string): ToolDefinition | undefined {
  return getToolRegistry().get(name);
}

/**
 * Get all tools from the global registry
 */
export function getAllTools(): ToolDefinition[] {
  return getToolRegistry().getAll();
}

// ============================================================================
// Tool Definition Helpers
// ============================================================================

/**
 * Define a tool with defaults
 */
export function defineTool<
  Input extends z.ZodType<object>,
  Output = unknown,
>(def: {
  name: string;
  description: string;
  inputSchema: Input;
  call: (
    input: z.infer<Input>,
    context: import("./types").ToolCallContext
  ) => Promise<import("./types").ToolResult<Output>>;
  options?: import("./types").ToolOptions;
  validateInput?: (
    input: z.infer<Input>,
    context: import("./types").ToolCallContext
  ) => Promise<{ valid: boolean; error?: string }>;
  checkPermissions?: (
    input: z.infer<Input>,
    context: import("./types").ToolCallContext
  ) => Promise<import("./types").PermissionResult>;
  userFacingName?: (input: Partial<z.infer<Input>>) => string;
  getActivityDescription?: (input: Partial<z.infer<Input>>) => string | null;
  getPath?: (input: z.infer<Input>) => string | undefined;
  aliases?: string[];
  searchHint?: string;
}): ToolDefinition<Input, Output> {
  const options: import("./types").ToolOptions = {
    maxResultSizeChars: def.options?.maxResultSizeChars ?? 50000,
    isEnabled: def.options?.isEnabled ?? true,
    isConcurrencySafe: def.options?.isConcurrencySafe ?? false,
    isReadOnly: def.options?.isReadOnly ?? false,
    isDestructive: def.options?.isDestructive ?? false,
    requiresUserInteraction: def.options?.requiresUserInteraction ?? false,
    ...def.options,
  };

  return {
    name: def.name,
    description: def.description,
    inputSchema: def.inputSchema,
    call: def.call,
    options,
    validateInput: def.validateInput,
    checkPermissions: def.checkPermissions,
    userFacingName: def.userFacingName,
    getActivityDescription: def.getActivityDescription,
    getPath: def.getPath,
    aliases: def.aliases,
    searchHint: def.searchHint,
  };
}

import { z } from "zod";
