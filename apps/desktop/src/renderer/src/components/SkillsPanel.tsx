import { useState, useEffect } from "react";
import {
  X,
  Zap,
  Plus,
  Search,
  Code,
  Shield,
  FileCode,
  Sparkles,
  RefreshCw,
  Edit2,
  Trash2,
  ChevronRight,
  Keyboard,
  Package,
  Star,
} from "lucide-react";

// Skill types
interface Skill {
  id: string;
  name: string;
  description: string;
  shortcut?: string;
  prompt: string;
  group: "builtin" | "custom" | "installed";
  icon: React.ComponentType<{ className?: string }>;
  usageInstructions?: string;
}

// Built-in skills mock data
const builtInSkills: Skill[] = [
  {
    id: "review",
    name: "/review",
    description: "Review a pull request",
    shortcut: "Ctrl+R",
    prompt: "Review the changes in this pull request. Analyze code quality, potential bugs, and suggest improvements.",
    group: "builtin",
    icon: Code,
    usageInstructions: "Use this skill when you need to review a PR. It will analyze the code changes, check for potential issues, and provide feedback on code quality, design patterns, and best practices.",
  },
  {
    id: "init",
    name: "/init",
    description: "Initialize project with CLAUDE.md",
    prompt: "Initialize a new CLAUDE.md file with codebase documentation. Analyze the project structure and create comprehensive documentation.",
    group: "builtin",
    icon: FileCode,
    usageInstructions: "Run this skill at the start of a new project to create a CLAUDE.md file that documents the codebase structure, conventions, and important files.",
  },
  {
    id: "security",
    name: "/security",
    description: "Security review of code",
    shortcut: "Ctrl+Shift+S",
    prompt: "Perform a comprehensive security review of the codebase. Check for vulnerabilities, insecure patterns, and potential attack vectors.",
    group: "builtin",
    icon: Shield,
    usageInstructions: "Use this skill to identify security vulnerabilities in your code. It checks for common issues like SQL injection, XSS, insecure dependencies, and more.",
  },
  {
    id: "simplify",
    name: "/simplify",
    description: "Simplify and refactor code",
    prompt: "Review changed code for reuse, quality, and efficiency, then fix any issues found.",
    group: "builtin",
    icon: Sparkles,
    usageInstructions: "This skill analyzes your code for complexity and suggests simplifications. It helps improve code readability and maintainability.",
  },
  {
    id: "loop",
    name: "/loop",
    description: "Run prompt on recurring interval",
    prompt: "Run a prompt or slash command on a recurring interval. Useful for monitoring tasks or periodic checks.",
    group: "builtin",
    icon: RefreshCw,
    usageInstructions: "Set up recurring tasks that run automatically at specified intervals. Great for monitoring, automated checks, or scheduled operations.",
  },
];

// Navigation groups
const skillGroups = [
  { id: "builtin", icon: Star, label: "Built-in", count: builtInSkills.length },
  { id: "custom", icon: Edit2, label: "Custom", count: 0 },
  { id: "installed", icon: Package, label: "Installed", count: 0 },
];

interface SkillsPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

export function SkillsPanel({ isOpen, onClose }: SkillsPanelProps) {
  const [activeGroup, setActiveGroup] = useState<string>("builtin");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSkill, setSelectedSkill] = useState<Skill | null>(null);
  const [customSkills, setCustomSkills] = useState<Skill[]>([]);
  const [installedSkills, setInstalledSkills] = useState<Skill[]>([]);
  const [isEditing, setIsEditing] = useState(false);
  const [editingSkill, setEditingSkill] = useState<Partial<Skill> | null>(null);
  const [saved, setSaved] = useState(false);

  // Load custom skills from localStorage
  useEffect(() => {
    const savedSkills = localStorage.getItem("workmate-custom-skills");
    if (savedSkills) {
      try {
        setCustomSkills(JSON.parse(savedSkills));
      } catch (e) {
        console.error("Failed to load custom skills:", e);
      }
    }

    const savedInstalled = localStorage.getItem("workmate-installed-skills");
    if (savedInstalled) {
      try {
        setInstalledSkills(JSON.parse(savedInstalled));
      } catch (e) {
        console.error("Failed to load installed skills:", e);
      }
    }
  }, []);

  // Save custom skills to localStorage
  const saveCustomSkills = (skills: Skill[]) => {
    setCustomSkills(skills);
    localStorage.setItem("workmate-custom-skills", JSON.stringify(skills));
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  // Get all skills for current group
  const getCurrentSkills = (): Skill[] => {
    switch (activeGroup) {
      case "builtin":
        return builtInSkills;
      case "custom":
        return customSkills;
      case "installed":
        return installedSkills;
      default:
        return [];
    }
  };

  // Filter skills by search query
  const filteredSkills = getCurrentSkills().filter(
    (skill) =>
      skill.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      skill.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Update group counts
  const groupsWithCounts = skillGroups.map((group) => ({
    ...group,
    count:
      group.id === "builtin"
        ? builtInSkills.length
        : group.id === "custom"
          ? customSkills.length
          : installedSkills.length,
  }));

  // Create new skill
  const handleCreateSkill = () => {
    setIsEditing(true);
    setEditingSkill({
      id: `custom-${Date.now()}`,
      name: "",
      description: "",
      prompt: "",
      group: "custom",
      icon: Zap,
    });
  };

  // Edit existing skill
  const handleEditSkill = (skill: Skill) => {
    setIsEditing(true);
    setEditingSkill({ ...skill });
  };

  // Save skill
  const handleSaveSkill = () => {
    if (!editingSkill?.name || !editingSkill?.prompt) return;

    const newSkill: Skill = {
      id: editingSkill.id || `custom-${Date.now()}`,
      name: editingSkill.name.startsWith("/") ? editingSkill.name : `/${editingSkill.name}`,
      description: editingSkill.description || "",
      prompt: editingSkill.prompt,
      shortcut: editingSkill.shortcut,
      group: "custom",
      icon: Zap,
      usageInstructions: editingSkill.usageInstructions,
    };

    // Check if editing existing or creating new
    const existingIndex = customSkills.findIndex((s) => s.id === newSkill.id);
    if (existingIndex >= 0) {
      const updated = [...customSkills];
      updated[existingIndex] = newSkill;
      saveCustomSkills(updated);
    } else {
      saveCustomSkills([...customSkills, newSkill]);
    }

    setIsEditing(false);
    setEditingSkill(null);
    setSelectedSkill(newSkill);
  };

  // Delete skill
  const handleDeleteSkill = (skillId: string) => {
    const updated = customSkills.filter((s) => s.id !== skillId);
    saveCustomSkills(updated);
    if (selectedSkill?.id === skillId) {
      setSelectedSkill(null);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="flex h-[80vh] w-[1000px] max-w-[95vw] overflow-hidden rounded-xl bg-bg-primary shadow-2xl">
        {/* Left Navigation */}
        <nav className="w-52 shrink-0 border-r border-border bg-bg-secondary">
          <div className="flex h-14 items-center justify-between px-4">
            <h2 className="text-lg font-semibold text-text-primary">Skills</h2>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-text-tertiary transition-colors hover:bg-gray-200 hover:text-text-primary"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="p-2">
            {groupsWithCounts.map((group) => (
              <button
                key={group.id}
                onClick={() => {
                  setActiveGroup(group.id);
                  setSelectedSkill(null);
                  setIsEditing(false);
                }}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                  activeGroup === group.id
                    ? "bg-gray-200 text-text-primary"
                    : "text-text-secondary hover:bg-gray-100 hover:text-text-primary"
                }`}
              >
                <div className="flex items-center gap-2">
                  <group.icon className="h-4 w-4 shrink-0" />
                  <span>{group.label}</span>
                </div>
                {group.count > 0 && (
                  <span className="rounded-full bg-gray-200 px-2 py-0.5 text-xs text-text-tertiary">
                    {group.count}
                  </span>
                )}
              </button>
            ))}
          </div>
        </nav>

        {/* Middle - Skills List */}
        <div className="flex w-72 flex-col border-r border-border">
          {/* Search */}
          <div className="border-b border-border p-3">
            <div className="flex items-center gap-2 rounded-lg bg-gray-100 px-3 py-2">
              <Search className="h-4 w-4 text-text-tertiary" />
              <input
                type="text"
                placeholder="Search skills..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-transparent text-sm outline-none placeholder:text-text-tertiary"
              />
            </div>
          </div>

          {/* Skills List */}
          <div className="flex-1 overflow-y-auto p-2">
            {filteredSkills.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center px-4 text-center">
                <Zap className="mb-2 h-8 w-8 text-text-tertiary" />
                <p className="text-sm text-text-secondary">
                  {activeGroup === "custom"
                    ? "No custom skills yet"
                    : activeGroup === "installed"
                      ? "No installed skills"
                      : "No skills found"}
                </p>
                {activeGroup === "custom" && (
                  <button
                    onClick={handleCreateSkill}
                    className="mt-3 flex items-center gap-1 text-sm text-black hover:underline"
                  >
                    <Plus className="h-4 w-4" />
                    Create your first skill
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-1">
                {filteredSkills.map((skill) => (
                  <button
                    key={skill.id}
                    onClick={() => {
                      setSelectedSkill(skill);
                      setIsEditing(false);
                    }}
                    className={`flex w-full items-start gap-3 rounded-lg p-3 text-left transition-colors ${
                      selectedSkill?.id === skill.id
                        ? "bg-gray-200 text-text-primary"
                        : "text-text-secondary hover:bg-gray-100 hover:text-text-primary"
                    }`}
                  >
                    <skill.icon className="mt-0.5 h-5 w-5 shrink-0 text-text-tertiary" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between">
                        <span className="font-medium">{skill.name}</span>
                        {skill.shortcut && (
                          <div className="flex items-center gap-1 text-xs text-text-tertiary">
                            <Keyboard className="h-3 w-3" />
                            <span>{skill.shortcut}</span>
                          </div>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-text-tertiary">
                        {skill.description}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Create Button for Custom */}
          {activeGroup === "custom" && (
            <div className="border-t border-border p-3">
              <button
                onClick={handleCreateSkill}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-black py-2 text-sm font-medium text-white transition-colors hover:bg-gray-800"
              >
                <Plus className="h-4 w-4" />
                New Skill
              </button>
            </div>
          )}
        </div>

        {/* Right - Skill Detail / Editor */}
        <div className="flex flex-1 flex-col">
          {isEditing ? (
            // Editor Mode
            <>
              <div className="flex h-14 items-center justify-between border-b border-border px-6">
                <h3 className="text-base font-medium text-text-primary">
                  {editingSkill?.id && customSkills.find((s) => s.id === editingSkill.id)
                    ? "Edit Skill"
                    : "New Skill"}
                </h3>
              </div>
              <div className="flex-1 overflow-y-auto p-6">
                <div className="mx-auto max-w-xl space-y-4">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-text-primary">
                      Name
                    </label>
                    <input
                      type="text"
                      value={editingSkill?.name || ""}
                      onChange={(e) =>
                        setEditingSkill((prev) => ({ ...prev, name: e.target.value }))
                      }
                      placeholder="/my-skill"
                      className="w-full rounded-lg border border-border bg-bg-tertiary px-3 py-2 text-sm text-text-primary outline-none focus:border-gray-400 focus:ring-1 focus:ring-gray-400"
                    />
                    <p className="mt-1 text-xs text-text-tertiary">
                      Start with / for slash command style
                    </p>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-text-primary">
                      Description
                    </label>
                    <input
                      type="text"
                      value={editingSkill?.description || ""}
                      onChange={(e) =>
                        setEditingSkill((prev) => ({ ...prev, description: e.target.value }))
                      }
                      placeholder="Brief description of what this skill does"
                      className="w-full rounded-lg border border-border bg-bg-tertiary px-3 py-2 text-sm text-text-primary outline-none focus:border-gray-400 focus:ring-1 focus:ring-gray-400"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-text-primary">
                      Shortcut (optional)
                    </label>
                    <input
                      type="text"
                      value={editingSkill?.shortcut || ""}
                      onChange={(e) =>
                        setEditingSkill((prev) => ({ ...prev, shortcut: e.target.value }))
                      }
                      placeholder="Ctrl+Shift+K"
                      className="w-full rounded-lg border border-border bg-bg-tertiary px-3 py-2 text-sm text-text-primary outline-none focus:border-gray-400 focus:ring-1 focus:ring-gray-400"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-text-primary">
                      Prompt
                    </label>
                    <textarea
                      value={editingSkill?.prompt || ""}
                      onChange={(e) =>
                        setEditingSkill((prev) => ({ ...prev, prompt: e.target.value }))
                      }
                      placeholder="Enter the prompt that will be sent to the AI when this skill is triggered..."
                      rows={6}
                      className="w-full resize-none rounded-lg border border-border bg-bg-tertiary px-3 py-2 text-sm text-text-primary outline-none focus:border-gray-400 focus:ring-1 focus:ring-gray-400"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-text-primary">
                      Usage Instructions (optional)
                    </label>
                    <textarea
                      value={editingSkill?.usageInstructions || ""}
                      onChange={(e) =>
                        setEditingSkill((prev) => ({ ...prev, usageInstructions: e.target.value }))
                      }
                      placeholder="Instructions on how to use this skill..."
                      rows={3}
                      className="w-full resize-none rounded-lg border border-border bg-bg-tertiary px-3 py-2 text-sm text-text-primary outline-none focus:border-gray-400 focus:ring-1 focus:ring-gray-400"
                    />
                  </div>
                </div>
              </div>
              <div className="flex h-16 items-center justify-end gap-3 border-t border-border px-6">
                <button
                  onClick={() => {
                    setIsEditing(false);
                    setEditingSkill(null);
                  }}
                  className="rounded-lg px-4 py-2 text-sm font-medium text-text-secondary transition-colors hover:bg-gray-100 hover:text-text-primary"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveSkill}
                  disabled={!editingSkill?.name || !editingSkill?.prompt}
                  className="rounded-lg bg-black px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-gray-800 disabled:opacity-50"
                >
                  Save Skill
                </button>
              </div>
            </>
          ) : selectedSkill ? (
            // Detail View
            <>
              <div className="flex h-14 items-center justify-between border-b border-border px-6">
                <div className="flex items-center gap-3">
                  <selectedSkill.icon className="h-5 w-5 text-text-secondary" />
                  <h3 className="text-base font-medium text-text-primary">
                    {selectedSkill.name}
                  </h3>
                </div>
                {selectedSkill.group === "custom" && (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleEditSkill(selectedSkill)}
                      className="rounded-lg p-2 text-text-tertiary transition-colors hover:bg-gray-100 hover:text-text-primary"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => handleDeleteSkill(selectedSkill.id)}
                      className="rounded-lg p-2 text-text-tertiary transition-colors hover:bg-gray-100 hover:text-red-500"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
              <div className="flex-1 overflow-y-auto p-6">
                <div className="mx-auto max-w-xl space-y-6">
                  {/* Description */}
                  <div>
                    <h4 className="mb-2 text-sm font-medium text-text-primary">Description</h4>
                    <p className="text-sm text-text-secondary">{selectedSkill.description}</p>
                  </div>

                  {/* Shortcut */}
                  {selectedSkill.shortcut && (
                    <div className="flex items-center gap-2">
                      <Keyboard className="h-4 w-4 text-text-tertiary" />
                      <span className="rounded bg-gray-100 px-2 py-0.5 font-mono text-sm text-text-secondary">
                        {selectedSkill.shortcut}
                      </span>
                    </div>
                  )}

                  {/* Usage Instructions */}
                  {selectedSkill.usageInstructions && (
                    <div>
                      <h4 className="mb-2 text-sm font-medium text-text-primary">
                        How to use
                      </h4>
                      <p className="text-sm text-text-secondary">
                        {selectedSkill.usageInstructions}
                      </p>
                    </div>
                  )}

                  {/* Prompt Preview */}
                  <div>
                    <h4 className="mb-2 text-sm font-medium text-text-primary">Prompt</h4>
                    <div className="rounded-lg border border-border bg-bg-secondary p-4">
                      <pre className="whitespace-pre-wrap font-mono text-xs text-text-secondary">
                        {selectedSkill.prompt}
                      </pre>
                    </div>
                  </div>
                </div>
              </div>
              <div className="flex h-16 items-center justify-end gap-3 border-t border-border px-6">
                <button
                  onClick={() => {
                    // TODO: Trigger skill
                    onClose();
                  }}
                  className="flex items-center gap-2 rounded-lg bg-black px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-gray-800"
                >
                  <Zap className="h-4 w-4" />
                  Run Skill
                </button>
              </div>
            </>
          ) : (
            // Empty State
            <div className="flex h-full flex-col items-center justify-center text-center">
              <Zap className="mb-3 h-12 w-12 text-text-tertiary" />
              <h3 className="mb-1 text-base font-medium text-text-primary">
                Select a skill to view details
              </h3>
              <p className="text-sm text-text-tertiary">
                Choose a skill from the list to see its prompt and usage instructions
              </p>
              {activeGroup === "custom" && customSkills.length === 0 && (
                <button
                  onClick={handleCreateSkill}
                  className="mt-4 flex items-center gap-2 rounded-lg bg-black px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-gray-800"
                >
                  <Plus className="h-4 w-4" />
                  Create your first skill
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
