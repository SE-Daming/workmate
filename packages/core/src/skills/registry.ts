/**
 * Skill Registry
 *
 * Manages registration and lookup of skills
 */

import type { SkillDefinition, SkillRegistry as ISkillRegistry } from "./types";

/**
 * In-memory skill registry
 */
export class SkillRegistryImpl implements ISkillRegistry {
  private skills: Map<string, SkillDefinition> = new Map();

  /**
   * Register a skill
   */
  register(skill: SkillDefinition): void {
    if (this.skills.has(skill.name)) {
      console.warn(`[SkillRegistry] Skill "${skill.name}" is already registered, overwriting`);
    }
    this.skills.set(skill.name, skill);

    // Register aliases
    if (skill.aliases) {
      for (const alias of skill.aliases) {
        if (this.skills.has(alias) && this.skills.get(alias)?.name !== skill.name) {
          console.warn(
            `[SkillRegistry] Alias "${alias}" is already registered by another skill, overwriting`
          );
        }
        this.skills.set(alias, skill);
      }
    }
  }

  /**
   * Unregister a skill
   */
  unregister(name: string): boolean {
    const skill = this.skills.get(name);
    if (!skill) {
      return false;
    }

    // Remove the skill and its aliases
    this.skills.delete(skill.name);
    if (skill.aliases) {
      for (const alias of skill.aliases) {
        if (this.skills.get(alias)?.name === skill.name) {
          this.skills.delete(alias);
        }
      }
    }

    return true;
  }

  /**
   * Get a skill by name or alias
   */
  get(name: string): SkillDefinition | undefined {
    return this.skills.get(name);
  }

  /**
   * Get all registered skills (unique by name)
   */
  getAll(): SkillDefinition[] {
    const seen = new Set<string>();
    const skills: SkillDefinition[] = [];

    for (const skill of this.skills.values()) {
      if (!seen.has(skill.name)) {
        seen.add(skill.name);
        skills.push(skill);
      }
    }

    return skills;
  }

  /**
   * Get skills by names
   */
  getByNames(names: string[]): SkillDefinition[] {
    return names
      .map((name) => this.get(name))
      .filter((s): s is SkillDefinition => s !== undefined);
  }

  /**
   * Filter skills by predicate
   */
  filter(predicate: (skill: SkillDefinition) => boolean): SkillDefinition[] {
    return this.getAll().filter(predicate);
  }

  /**
   * Check if a skill is registered
   */
  has(name: string): boolean {
    return this.skills.has(name);
  }

  /**
   * Get number of unique skills
   */
  size(): number {
    return this.getAll().length;
  }

  /**
   * Clear all skills
   */
  clear(): void {
    this.skills.clear();
  }
}

// ============================================================================
// Global Registry Instance
// ============================================================================

let globalRegistry: SkillRegistryImpl | null = null;

/**
 * Get the global skill registry
 */
export function getSkillRegistry(): SkillRegistryImpl {
  if (!globalRegistry) {
    globalRegistry = new SkillRegistryImpl();
  }
  return globalRegistry;
}

/**
 * Register a skill with the global registry
 */
export function registerSkill(skill: SkillDefinition): void {
  getSkillRegistry().register(skill);
}

/**
 * Get a skill from the global registry
 */
export function getSkill(name: string): SkillDefinition | undefined {
  return getSkillRegistry().get(name);
}

/**
 * Get all skills from the global registry
 */
export function getAllSkills(): SkillDefinition[] {
  return getSkillRegistry().getAll();
}

// ============================================================================
// Skill Definition Helpers
// ============================================================================

/**
 * Define a skill with defaults
 */
export function defineSkill(def: {
  name: string;
  description: string;
  content?: string;
  getPrompt?: (args: string) => string | Promise<string>;
  aliases?: string[];
  whenToUse?: string;
  argumentHint?: string;
  allowedTools?: string[];
  model?: string;
  isBuiltIn?: boolean;
  userInvocable?: boolean;
}): SkillDefinition {
  return {
    name: def.name,
    description: def.description,
    content: def.content,
    getPrompt: def.getPrompt,
    aliases: def.aliases,
    whenToUse: def.whenToUse,
    argumentHint: def.argumentHint,
    allowedTools: def.allowedTools ?? [],
    model: def.model,
    isBuiltIn: def.isBuiltIn ?? false,
    userInvocable: def.userInvocable ?? true,
    source: def.isBuiltIn ? "bundled" : "file",
  };
}
