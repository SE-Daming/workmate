/**
 * Skills Module
 *
 * Provides skill management and execution for Workmate
 */

// Types
export * from "./types";

// Registry
export {
  SkillRegistryImpl,
  getSkillRegistry,
  registerSkill,
  getSkill,
  getAllSkills,
  defineSkill,
} from "./registry";

// Executor
export {
  executeSkill,
  getSkillPrompt,
  getAvailableSkillDescriptions,
  skillsToApiTools,
} from "./executor";

// Built-in Skills
export {
  registerBuiltinSkills,
  HelpSkill,
  ExplainSkill,
  FixSkill,
  RefactorSkill,
  TestSkill,
  DocumentSkill,
  SearchSkill,
  ImplementSkill,
  ReviewSkill,
} from "./builtin";
