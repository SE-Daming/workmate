/**
 * Tools Module
 *
 * Provides tool definition, registration, and execution for Workmate.
 * Based on Claude Code's tool architecture, adapted for desktop use.
 */

// Types
export * from "./types";

// Registry
export {
  ToolRegistryImpl,
  getToolRegistry,
  registerTool,
  getTool,
  getAllTools,
  defineTool,
} from "./registry";

// Executor
export {
  executeTool,
  executeToolsParallel,
  resultToToolResultBlock,
  toolsToApiSchemas,
} from "./executor";

// Built-in Tools
export {
  FileReadTool,
  FileWriteTool,
  FileEditTool,
  BashTool,
  GlobTool,
  registerBuiltinTools,
  FileReadInputSchema,
  FileWriteInputSchema,
  FileEditInputSchema,
  BashInputSchema,
  GlobInputSchema,
} from "./builtin";
