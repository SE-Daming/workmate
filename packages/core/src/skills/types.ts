/**
 * Skills Types
 *
 * Types for the Skills system
 */

// ============================================================================
// Skill Definition Types
// ============================================================================

/**
 * Skill definition
 */
export interface SkillDefinition {
  /** Unique skill name */
  name: string;
  /** Human-readable description */
  description: string;
  /** Aliases for the skill */
  aliases?: string[];
  /** When to use this skill */
  whenToUse?: string;
  /** Argument hint for the skill */
  argumentHint?: string;
  /** Tools allowed for this skill */
  allowedTools?: string[];
  /** Model to use for this skill */
  model?: string;
  /** Disable automatic model invocation */
  disableModelInvocation?: boolean;
  /** Whether the skill is user-invocable */
  userInvocable?: boolean;
  /** Whether the skill is built-in */
  isBuiltIn?: boolean;
  /** Source of the skill */
  source?: "bundled" | "file" | "plugin" | "mcp";
  /** File path the skill was loaded from */
  loadedFrom?: string;
  /** Skill content/prompt */
  content?: string;
  /** Get the prompt for the skill */
  getPrompt?: (args: string) => string | Promise<string>;
  /** Hooks for the skill */
  hooks?: SkillHooks;
}

/**
 * Skill hooks
 */
export interface SkillHooks {
  /** Pre-invocation hook */
  preInvoke?: (args: string, context: SkillContext) => Promise<void>;
  /** Post-invocation hook */
  postInvoke?: (args: string, result: SkillResult, context: SkillContext) => Promise<void>;
}

/**
 * Skill execution context
 */
export interface SkillContext {
  /** Working directory */
  cwd: string;
  /** Environment variables */
  env?: Record<string, string>;
  /** Timeout in milliseconds */
  timeout?: number;
  /** Abort signal */
  abortSignal?: AbortSignal;
  /** Additional context */
  [key: string]: unknown;
}

/**
 * Skill execution result
 */
export interface SkillResult {
  success: boolean;
  output?: string;
  error?: string;
  metadata?: Record<string, unknown>;
}

// ============================================================================
// Skill Registry Types
// ============================================================================

/**
 * Skill registry interface
 */
export interface SkillRegistry {
  register(skill: SkillDefinition): void;
  unregister(name: string): boolean;
  get(name: string): SkillDefinition | undefined;
  getAll(): SkillDefinition[];
  getByNames(names: string[]): SkillDefinition[];
  filter(predicate: (skill: SkillDefinition) => boolean): SkillDefinition[];
}

// ============================================================================
// Skill Loader Types
// ============================================================================

/**
 * Options for loading skills from a directory
 */
export interface SkillLoaderOptions {
  /** Directory to load skills from */
  directory: string;
  /** Whether to load recursively */
  recursive?: boolean;
  /** File extensions to consider */
  extensions?: string[];
  /** Source label for loaded skills */
  source?: "file" | "plugin";
}

/**
 * Parsed skill from file
 */
export interface ParsedSkill extends SkillDefinition {
  /** Raw frontmatter */
  frontmatter?: Record<string, unknown>;
  /** Raw content without frontmatter */
  rawContent?: string;
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Check if a skill matches the given name (primary name or alias)
 */
export function skillMatchesName(
  skill: { name: string; aliases?: string[] },
  name: string
): boolean {
  return skill.name === name || (skill.aliases?.includes(name) ?? false);
}

/**
 * Find a skill by name or alias
 */
export function findSkillByName(
  skills: SkillDefinition[],
  name: string
): SkillDefinition | undefined {
  return skills.find((s) => skillMatchesName(s, name));
}

/**
 * Generate a unique skill ID
 */
export function generateSkillId(): string {
  return `skill_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}
