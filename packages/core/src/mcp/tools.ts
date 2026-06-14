/**
 * MCP Tool Integration
 *
 * Converts MCP tools to Workmate tool definitions
 */

import { z } from "zod";
import { defineTool } from "../tools/registry";
import type { ToolDefinition } from "../tools/types";
import type { MCPTool } from "./types";
import { getMCPManager } from "./manager";

/**
 * Convert MCP tool to Workmate tool definition
 */
export function mcpToolToWorkmateTool(mcpTool: MCPTool): ToolDefinition {
  // Create a Zod schema from the MCP tool's input schema
  const inputSchema = jsonSchemaToZod(mcpTool.inputSchema);

  return defineTool({
    name: `mcp__${mcpTool.serverName}__${mcpTool.originalName}`,
    description: mcpTool.description ?? `MCP tool: ${mcpTool.originalName}`,
    inputSchema,
    call: async (input, context) => {
      try {
        const manager = getMCPManager();
        const result = await manager.callTool(
          mcpTool.serverName,
          mcpTool.originalName,
          input as Record<string, unknown>
        );

        return {
          success: true,
          data: result,
        };
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : String(error),
        };
      }
    },
    options: {
      isReadOnly: false, // MCP tools may modify state
      isConcurrencySafe: false,
      maxResultSizeChars: 100000,
    },
    userFacingName: () => mcpTool.originalName,
    getActivityDescription: () => `Running ${mcpTool.originalName}`,
  });
}

/**
 * Convert all MCP tools to Workmate tools
 */
export function convertMCPTools(mcpTools: MCPTool[]): ToolDefinition[] {
  return mcpTools.map(mcpToolToWorkmateTool);
}

/**
 * Register MCP tools with the global tool registry
 */
export function registerMCPTools(mcpTools: MCPTool[]): void {
  const workmateTools = convertMCPTools(mcpTools);

  for (const tool of workmateTools) {
    const { registerTool } = require("../tools/registry");
    registerTool(tool);
  }
}

/**
 * Convert JSON Schema to Zod schema
 */
function jsonSchemaToZod(schema: unknown): z.ZodType<object> {
  if (!schema || typeof schema !== "object") {
    return z.object({});
  }

  const schemaObj = schema as Record<string, unknown>;

  if (schemaObj.type !== "object") {
    return z.object({});
  }

  const properties = schemaObj.properties as Record<string, unknown> | undefined;
  const required = new Set((schemaObj.required as string[]) ?? []);

  if (!properties || typeof properties !== "object") {
    return z.object({});
  }

  const zodProperties: Record<string, z.ZodType> = {};

  for (const [key, propSchema] of Object.entries(properties)) {
    const zodType = jsonSchemaPropertyToZod(propSchema);
    if (required.has(key)) {
      zodProperties[key] = zodType;
    } else {
      zodProperties[key] = zodType.optional();
    }
  }

  return z.object(zodProperties);
}

/**
 * Convert a JSON Schema property to Zod type
 */
function jsonSchemaPropertyToZod(schema: unknown): z.ZodType {
  if (!schema || typeof schema !== "object") {
    return z.unknown();
  }

  const schemaObj = schema as Record<string, unknown>;
  const type = schemaObj.type;

  switch (type) {
    case "string":
      return z.string();

    case "number":
    case "integer":
      return z.number();

    case "boolean":
      return z.boolean();

    case "array": {
      const items = jsonSchemaPropertyToZod(schemaObj.items);
      return z.array(items);
    }

    case "object": {
      return jsonSchemaToZod(schema);
    }

    case "null":
      return z.null();

    default:
      // Handle enum
      if (schemaObj.enum && Array.isArray(schemaObj.enum)) {
        const enumValues = schemaObj.enum as [string, ...string[]];
        return z.enum(enumValues);
      }

      // Handle oneOf
      if (schemaObj.oneOf && Array.isArray(schemaObj.oneOf)) {
        const oneOfTypes = (schemaObj.oneOf as unknown[]).map(jsonSchemaPropertyToZod);
        return z.union(oneOfTypes as [z.ZodType, z.ZodType]);
      }

      // Handle anyOf
      if (schemaObj.anyOf && Array.isArray(schemaObj.anyOf)) {
        const anyOfTypes = (schemaObj.anyOf as unknown[]).map(jsonSchemaPropertyToZod);
        return z.union(anyOfTypes as [z.ZodType, z.ZodType]);
      }

      return z.unknown();
  }
}
