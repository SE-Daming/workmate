/**
 * Built-in Skills
 *
 * Default skills that come with Workmate
 */

import { defineSkill, registerSkill } from "./registry";

/**
 * Help skill - Show available skills
 */
const HelpSkill = defineSkill({
  name: "help",
  description: "Show available skills and their descriptions",
  getPrompt: () => {
    return `List all available skills with their descriptions. Group them by category if possible.`;
  },
  whenToUse: "When the user wants to know what skills are available",
  isBuiltIn: true,
});

/**
 * Explain skill - Explain code or concept
 */
const ExplainSkill = defineSkill({
  name: "explain",
  description: "Explain code, concepts, or files in detail",
  content: `Please explain the following in detail:

$ARGUMENTS

Provide:
1. A clear summary
2. Key concepts or components
3. How it works step by step
4. Any important details or edge cases`,
  argumentHint: "Code, file path, or concept to explain",
  whenToUse: "When the user wants to understand how something works",
  isBuiltIn: true,
});

/**
 * Fix skill - Fix bugs or issues
 */
const FixSkill = defineSkill({
  name: "fix",
  description: "Fix bugs, errors, or issues in code",
  content: `Please fix the following issue:

$ARGUMENTS

Analyze the problem:
1. Identify the root cause
2. Propose a fix
3. Implement the fix
4. Verify the fix works

Make sure to:
- Not break existing functionality
- Add tests if appropriate
- Document any changes made`,
  argumentHint: "Description of the bug or error message",
  whenToUse: "When there's a bug or error that needs to be fixed",
  isBuiltIn: true,
});

/**
 * Refactor skill - Improve code structure
 */
const RefactorSkill = defineSkill({
  name: "refactor",
  description: "Refactor code to improve structure, readability, or performance",
  content: `Please refactor the following:

$ARGUMENTS

Goals:
1. Improve code structure
2. Enhance readability
3. Remove duplication
4. Apply best practices

Ensure:
- Behavior remains unchanged
- Tests still pass
- No breaking changes`,
  argumentHint: "Code or file to refactor",
  whenToUse: "When code structure needs improvement",
  isBuiltIn: true,
});

/**
 * Test skill - Write tests
 */
const TestSkill = defineSkill({
  name: "test",
  description: "Write tests for code",
  content: `Please write tests for:

$ARGUMENTS

Include:
1. Unit tests for core logic
2. Edge cases
3. Error handling tests
4. Integration tests if appropriate

Use appropriate testing framework and follow testing best practices.`,
  argumentHint: "Code or file to test",
  whenToUse: "When tests need to be written or added",
  isBuiltIn: true,
});

/**
 * Document skill - Generate documentation
 */
const DocumentSkill = defineSkill({
  name: "document",
  description: "Generate documentation for code",
  content: `Please generate documentation for:

$ARGUMENTS

Include:
1. Overview/summary
2. API/function documentation
3. Usage examples
4. Parameter descriptions
5. Return value descriptions

Format as appropriate (JSDoc, README, etc.)`,
  argumentHint: "Code or file to document",
  whenToUse: "When documentation is needed",
  isBuiltIn: true,
});

/**
 * Search skill - Search codebase
 */
const SearchSkill = defineSkill({
  name: "search",
  description: "Search the codebase for patterns, functions, or files",
  content: `Please search for:

$ARGUMENTS

Use grep and glob tools to find:
1. Files matching the pattern
2. Code containing the pattern
3. Related definitions

Report all findings with context.`,
  argumentHint: "Pattern or query to search for",
  whenToUse: "When searching the codebase",
  isBuiltIn: true,
});

/**
 * Implement skill - Implement new feature
 */
const ImplementSkill = defineSkill({
  name: "implement",
  description: "Implement a new feature or functionality",
  content: `Please implement:

$ARGUMENTS

Steps:
1. Understand requirements
2. Design the solution
3. Implement the code
4. Add tests
5. Document the changes

Follow best practices and existing code patterns.`,
  argumentHint: "Description of what to implement",
  whenToUse: "When implementing new features",
  isBuiltIn: true,
});

/**
 * Review skill - Code review
 */
const ReviewSkill = defineSkill({
  name: "review",
  description: "Review code for quality, security, and best practices",
  content: `Please review:

$ARGUMENTS

Check for:
1. Code quality
2. Security issues
3. Performance concerns
4. Best practices
5. Potential bugs

Provide actionable feedback with specific recommendations.`,
  argumentHint: "Code or file to review",
  whenToUse: "When code review is needed",
  isBuiltIn: true,
});

// All built-in skills
const builtInSkills = [
  HelpSkill,
  ExplainSkill,
  FixSkill,
  RefactorSkill,
  TestSkill,
  DocumentSkill,
  SearchSkill,
  ImplementSkill,
  ReviewSkill,
];

/**
 * Register all built-in skills
 */
export function registerBuiltinSkills(): void {
  for (const skill of builtInSkills) {
    registerSkill(skill);
  }
}

// Re-export skills
export {
  HelpSkill,
  ExplainSkill,
  FixSkill,
  RefactorSkill,
  TestSkill,
  DocumentSkill,
  SearchSkill,
  ImplementSkill,
  ReviewSkill,
};
