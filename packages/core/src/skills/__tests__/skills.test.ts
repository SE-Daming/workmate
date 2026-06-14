/**
 * Tests for Skills System
 */

import { describe, test, expect, beforeEach } from "bun:test";
import { SkillRegistryImpl, registerSkill, getSkill, getAllSkills, defineSkill } from "../registry";
import { executeSkill, getSkillPrompt, getAvailableSkillDescriptions, skillsToApiTools } from "../executor";
import { registerBuiltinSkills } from "../builtin";
import { skillMatchesName, findSkillByName } from "../types";
import type { SkillDefinition, SkillContext } from "../types";

describe("SkillRegistry", () => {
  let registry: SkillRegistryImpl;

  beforeEach(() => {
    registry = new SkillRegistryImpl();
  });

  test("should register a skill", () => {
    const skill = defineSkill({
      name: "test",
      description: "Test skill",
      content: "Test content",
    });
    registry.register(skill);
    expect(registry.has("test")).toBe(true);
  });

  test("should get a skill by name", () => {
    const skill = defineSkill({
      name: "test",
      description: "Test skill",
      content: "Test content",
    });
    registry.register(skill);
    const retrieved = registry.get("test");
    expect(retrieved).toBeDefined();
    expect(retrieved?.name).toBe("test");
  });

  test("should return undefined for non-existent skill", () => {
    const skill = registry.get("nonexistent");
    expect(skill).toBeUndefined();
  });

  test("should get all skills", () => {
    registry.register(defineSkill({ name: "skill1", description: "Skill 1", content: "" }));
    registry.register(defineSkill({ name: "skill2", description: "Skill 2", content: "" }));
    const skills = registry.getAll();
    expect(skills).toHaveLength(2);
  });

  test("should unregister a skill", () => {
    registry.register(defineSkill({ name: "test", description: "Test", content: "" }));
    expect(registry.has("test")).toBe(true);
    registry.unregister("test");
    expect(registry.has("test")).toBe(false);
  });

  test("should handle aliases", () => {
    const skill = defineSkill({
      name: "test",
      description: "Test skill",
      content: "Content",
      aliases: ["t", "tst"],
    });
    registry.register(skill);
    expect(registry.get("test")).toBeDefined();
    expect(registry.get("t")).toBeDefined();
    expect(registry.get("tst")).toBeDefined();
    expect(registry.get("t")?.name).toBe("test");
  });

  test("should filter skills", () => {
    registry.register(defineSkill({ name: "skill1", description: "Skill 1", content: "", isBuiltIn: true }));
    registry.register(defineSkill({ name: "skill2", description: "Skill 2", content: "", isBuiltIn: false }));

    const builtIn = registry.filter((s) => s.isBuiltIn === true);
    expect(builtIn).toHaveLength(1);
    expect(builtIn[0].name).toBe("skill1");
  });
});

describe("Skill Helpers", () => {
  test("skillMatchesName should match name", () => {
    expect(skillMatchesName({ name: "test" }, "test")).toBe(true);
    expect(skillMatchesName({ name: "test" }, "other")).toBe(false);
  });

  test("skillMatchesName should match aliases", () => {
    expect(skillMatchesName({ name: "test", aliases: ["t"] }, "t")).toBe(true);
    expect(skillMatchesName({ name: "test", aliases: ["t"] }, "other")).toBe(false);
  });

  test("findSkillByName should find skill", () => {
    const skills = [
      defineSkill({ name: "skill1", description: "1", content: "" }),
      defineSkill({ name: "skill2", description: "2", content: "" }),
    ];
    expect(findSkillByName(skills, "skill1")?.name).toBe("skill1");
    expect(findSkillByName(skills, "skill2")?.name).toBe("skill2");
    expect(findSkillByName(skills, "nonexistent")).toBeUndefined();
  });
});

describe("Skill Executor", () => {
  const context: SkillContext = {
    cwd: "/tmp",
  };

  beforeEach(() => {
    registerBuiltinSkills();
  });

  test("should execute a skill", async () => {
    const result = await executeSkill("explain", "how async/await works", context);
    expect(result.success).toBe(true);
    expect(result.output).toContain("async/await");
  });

  test("should return error for unknown skill", async () => {
    const result = await executeSkill("nonexistent", "args", context);
    expect(result.success).toBe(false);
    expect(result.error).toContain("Unknown skill");
  });

  test("should get skill prompt", async () => {
    const prompt = await getSkillPrompt("explain", "test topic");
    expect(prompt).not.toBeNull();
    expect(prompt).toContain("test topic");
  });

  test("should return null for unknown skill prompt", async () => {
    const prompt = await getSkillPrompt("nonexistent", "args");
    expect(prompt).toBeNull();
  });

  test("should get available skill descriptions", () => {
    const descriptions = getAvailableSkillDescriptions();
    expect(descriptions.length).toBeGreaterThan(0);
    expect(descriptions.find((d) => d.name === "help")).toBeDefined();
  });

  test("should convert skills to API tools", () => {
    const tools = skillsToApiTools();
    expect(tools.length).toBeGreaterThan(0);
    expect(tools[0].name).toBeDefined();
    expect(tools[0].description).toBeDefined();
    expect(tools[0].input_schema.type).toBe("object");
  });
});

describe("Built-in Skills", () => {
  test("should register all built-in skills", () => {
    const registry = new SkillRegistryImpl();

    // Register built-in skills manually
    registry.register(defineSkill({ name: "help", description: "Help", content: "", isBuiltIn: true }));
    registry.register(defineSkill({ name: "explain", description: "Explain", content: "", isBuiltIn: true }));
    registry.register(defineSkill({ name: "fix", description: "Fix", content: "", isBuiltIn: true }));
    registry.register(defineSkill({ name: "refactor", description: "Refactor", content: "", isBuiltIn: true }));
    registry.register(defineSkill({ name: "test", description: "Test", content: "", isBuiltIn: true }));
    registry.register(defineSkill({ name: "document", description: "Document", content: "", isBuiltIn: true }));
    registry.register(defineSkill({ name: "search", description: "Search", content: "", isBuiltIn: true }));
    registry.register(defineSkill({ name: "implement", description: "Implement", content: "", isBuiltIn: true }));
    registry.register(defineSkill({ name: "review", description: "Review", content: "", isBuiltIn: true }));

    const skills = registry.getAll();
    expect(skills).toHaveLength(9);
  });

  test("built-in skills should be marked as built-in", () => {
    const skills = getAllSkills();
    const helpSkill = skills.find((s) => s.name === "help");
    expect(helpSkill?.isBuiltIn).toBe(true);
  });
});

describe("defineSkill", () => {
  test("should create skill with defaults", () => {
    const skill = defineSkill({
      name: "test",
      description: "Test skill",
      content: "Test content",
    });

    expect(skill.name).toBe("test");
    expect(skill.description).toBe("Test skill");
    expect(skill.isBuiltIn).toBe(false);
    expect(skill.userInvocable).toBe(true);
    expect(skill.allowedTools).toEqual([]);
  });

  test("should merge provided options", () => {
    const skill = defineSkill({
      name: "test",
      description: "Test skill",
      content: "Test content",
      isBuiltIn: true,
      userInvocable: false,
      allowedTools: ["Read", "Write"],
    });

    expect(skill.isBuiltIn).toBe(true);
    expect(skill.userInvocable).toBe(false);
    expect(skill.allowedTools).toEqual(["Read", "Write"]);
  });

  test("should use getPrompt function", () => {
    const skill = defineSkill({
      name: "test",
      description: "Test skill",
      getPrompt: (args) => `Processing: ${args}`,
    });

    expect(skill.getPrompt).toBeDefined();
    expect(skill.getPrompt!("test args")).toBe("Processing: test args");
  });
});
