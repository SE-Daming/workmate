/**
 * Skill Executor
 *
 * Executes skills and handles skill invocation
 */

import type { SkillDefinition, SkillContext, SkillResult } from "./types";
import { getSkill, getSkillRegistry } from "./registry";

/**
 * Execute a skill by name
 */
export async function executeSkill(
  name: string,
  args: string,
  context: SkillContext
): Promise<SkillResult> {
  // Find the skill
  const skill = getSkill(name);
  if (!skill) {
    return {
      success: false,
      error: `Unknown skill: ${name}`,
    };
  }

  // Check if skill is user-invocable
  if (skill.userInvocable === false) {
    return {
      success: false,
      error: `Skill ${name} is not user-invocable`,
    };
  }

  // Run pre-invocation hook if exists
  if (skill.hooks?.preInvoke) {
    await skill.hooks.preInvoke(args, context);
  }

  let result: SkillResult;

  try {
    // Get the prompt
    let prompt: string;
    if (skill.getPrompt) {
      prompt = await skill.getPrompt(args);
    } else if (skill.content) {
      // Substitute arguments into content
      prompt = substituteArguments(skill.content, args);
    } else {
      return {
        success: false,
        error: `Skill ${name} has no content or getPrompt function`,
      };
    }

    // Return the prompt (the actual execution would be handled by the Claude client)
    result = {
      success: true,
      output: prompt,
      metadata: {
        skillName: skill.name,
        model: skill.model,
        allowedTools: skill.allowedTools,
      },
    };

    // Run post-invocation hook if exists
    if (skill.hooks?.postInvoke) {
      await skill.hooks.postInvoke(args, result, context);
    }

    return result;
  } catch (error) {
    result = {
      success: false,
      error: error instanceof Error ? error.message : String(error),
    };

    // Run post-invocation hook even on error
    if (skill.hooks?.postInvoke) {
      await skill.hooks.postInvoke(args, result, context);
    }

    return result;
  }
}

/**
 * Get skill prompt for API call
 */
export async function getSkillPrompt(
  name: string,
  args: string
): Promise<string | null> {
  const skill = getSkill(name);
  if (!skill) {
    return null;
  }

  if (skill.getPrompt) {
    return skill.getPrompt(args);
  }

  if (skill.content) {
    return substituteArguments(skill.content, args);
  }

  return null;
}

/**
 * Get all available skills as descriptions
 */
export function getAvailableSkillDescriptions(): Array<{
  name: string;
  description: string;
  whenToUse?: string;
  argumentHint?: string;
}> {
  return getSkillRegistry()
    .getAll()
    .filter((s) => s.userInvocable !== false)
    .map((s) => ({
      name: s.name,
      description: s.description,
      whenToUse: s.whenToUse,
      argumentHint: s.argumentHint,
    }));
}

/**
 * Convert skills to API tool format
 */
export function skillsToApiTools(): Array<{
  name: string;
  description: string;
  input_schema: Record<string, unknown>;
}> {
  return getSkillRegistry()
    .getAll()
    .filter((s) => s.userInvocable !== false)
    .map((skill) => ({
      name: skill.name,
      description: skill.whenToUse
        ? `${skill.description}\n\nWhen to use: ${skill.whenToUse}`
        : skill.description,
      input_schema: {
        type: "object",
        properties: {
          args: {
            type: "string",
            description: skill.argumentHint ?? "Arguments for the skill",
          },
        },
        required: [],
      },
    }));
}

// ============================================================================
// Helpers
// ============================================================================

/**
 * Substitute arguments into skill content
 */
function substituteArguments(content: string, args: string): string {
  // Replace $ARGUMENTS placeholder
  return content.replace(/\$ARGUMENTS|\{\{arguments\}\}/g, args);
}
