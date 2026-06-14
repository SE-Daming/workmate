import { useState } from "react";
import {
  X,
  Webhook,
  Plus,
  ToggleLeft,
  ToggleRight,
  FileCode,
  Trash2,
  Edit3,
  Check,
} from "lucide-react";

// Trigger event types
type TriggerEvent =
  | "beforeToolCall"
  | "afterToolCall"
  | "beforeResponse"
  | "afterResponse"
  | "onSessionStart"
  | "onSessionEnd";

// Hook type
interface Hook {
  id: string;
  name: string;
  triggerEvent: TriggerEvent;
  description: string;
  script: string;
  enabled: boolean;
}

// Trigger event display configuration
const triggerEventConfig: Record<TriggerEvent, { label: string; description: string }> = {
  beforeToolCall: {
    label: "Before Tool Call",
    description: "Triggered before each tool execution",
  },
  afterToolCall: {
    label: "After Tool Call",
    description: "Triggered after each tool execution completes",
  },
  beforeResponse: {
    label: "Before Response",
    description: "Triggered before sending response to user",
  },
  afterResponse: {
    label: "After Response",
    description: "Triggered after response is sent",
  },
  onSessionStart: {
    label: "Session Start",
    description: "Triggered when a new session begins",
  },
  onSessionEnd: {
    label: "Session End",
    description: "Triggered when a session ends",
  },
};

// Mock data
const mockHooks: Hook[] = [
  {
    id: "1",
    name: "Auto-save chat",
    triggerEvent: "afterResponse",
    description: "Automatically save chat history to local file",
    script: "node scripts/save-chat.js",
    enabled: true,
  },
  {
    id: "2",
    name: "Log tool calls",
    triggerEvent: "beforeToolCall",
    description: "Log all tool call invocations for debugging",
    script: "echo '[TOOL] ${toolName}' >> logs/tools.log",
    enabled: true,
  },
  {
    id: "3",
    name: "Notify on complete",
    triggerEvent: "afterResponse",
    description: "Send notification when task is completed",
    script: "notify-send 'Workmate' 'Task completed!'",
    enabled: true,
  },
  {
    id: "4",
    name: "Auto-compact",
    triggerEvent: "onSessionEnd",
    description: "Automatically compact context to save memory",
    script: "node scripts/compact-context.js",
    enabled: false,
  },
  {
    id: "5",
    name: "Git auto-commit",
    triggerEvent: "afterToolCall",
    description: "Automatically commit Git changes when files are modified",
    script: "git add -A && git commit -m 'Auto commit by Workmate'",
    enabled: false,
  },
];

interface HooksPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

export function HooksPanel({ isOpen, onClose }: HooksPanelProps) {
  const [hooks, setHooks] = useState<Hook[]>(mockHooks);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingHook, setEditingHook] = useState<Hook | null>(null);
  const [saved, setSaved] = useState(false);

  // New hook form state
  const [newHook, setNewHook] = useState<Partial<Hook>>({
    name: "",
    triggerEvent: "afterResponse",
    description: "",
    script: "",
    enabled: true,
  });

  // Toggle hook enabled state
  const toggleHook = (id: string) => {
    setHooks((prev) =>
      prev.map((h) => (h.id === id ? { ...h, enabled: !h.enabled } : h))
    );
  };

  // Delete hook
  const deleteHook = (id: string) => {
    setHooks((prev) => prev.filter((h) => h.id !== id));
  };

  // Create new hook
  const createHook = () => {
    if (!newHook.name || !newHook.script) return;

    const hook: Hook = {
      id: `hook-${Date.now()}`,
      name: newHook.name,
      triggerEvent: newHook.triggerEvent as TriggerEvent,
      description: newHook.description || "",
      script: newHook.script,
      enabled: newHook.enabled ?? true,
    };

    setHooks((prev) => [...prev, hook]);
    setNewHook({
      name: "",
      triggerEvent: "afterResponse",
      description: "",
      script: "",
      enabled: true,
    });
    setShowCreateModal(false);
    showSavedIndicator();
  };

  // Update hook
  const updateHook = () => {
    if (!editingHook) return;

    setHooks((prev) =>
      prev.map((h) => (h.id === editingHook.id ? editingHook : h))
    );
    setEditingHook(null);
    showSavedIndicator();
  };

  // Show saved indicator
  const showSavedIndicator = () => {
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="flex h-[80vh] w-[900px] max-w-[95vw] flex-col overflow-hidden rounded-xl bg-bg-primary shadow-2xl">
        {/* Header */}
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-border px-6">
          <div className="flex items-center gap-3">
            <Webhook className="h-5 w-5 text-text-primary" />
            <h2 className="text-lg font-semibold text-text-primary">Hooks</h2>
            <span className="rounded-full bg-gray-200 px-2 py-0.5 text-xs text-text-tertiary">
              {hooks.length}
            </span>
          </div>
          <div className="flex items-center gap-3">
            {saved && (
              <div className="flex items-center gap-1.5 text-sm text-success">
                <Check className="h-4 w-4" />
                <span>Saved</span>
              </div>
            )}
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-text-tertiary transition-colors hover:bg-gray-200 hover:text-text-primary"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* Description */}
          <div className="mb-6 max-w-2xl">
            <p className="text-sm text-text-secondary">
              Hooks allow you to automate actions at specific points during the conversation
              lifecycle. Configure scripts to run before or after tool calls, responses, and
              session events.
            </p>
          </div>

          {/* Hook List */}
          <div className="space-y-3">
            {hooks.map((hook) => (
              <div
                key={hook.id}
                className={`rounded-lg border bg-bg-secondary transition-colors ${
                  hook.enabled ? "border-border" : "border-border opacity-60"
                }`}
              >
                <div className="flex items-center gap-4 p-4">
                  {/* Toggle */}
                  <button
                    onClick={() => toggleHook(hook.id)}
                    className="shrink-0 transition-transform hover:scale-105"
                    title={hook.enabled ? "Disable hook" : "Enable hook"}
                  >
                    {hook.enabled ? (
                      <ToggleRight className="h-6 w-6 text-green-500" />
                    ) : (
                      <ToggleLeft className="h-6 w-6 text-text-tertiary" />
                    )}
                  </button>

                  {/* Hook Info */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="font-medium text-text-primary">{hook.name}</h3>
                      <span className="rounded bg-blue-100 px-1.5 py-0.5 text-xs font-medium text-blue-700">
                        {triggerEventConfig[hook.triggerEvent].label}
                      </span>
                    </div>
                    <p className="mt-0.5 text-sm text-text-secondary">{hook.description}</p>
                    <div className="mt-2 flex items-center gap-1.5 text-xs text-text-tertiary">
                      <FileCode className="h-3 w-3" />
                      <code className="rounded bg-bg-tertiary px-1 py-0.5 font-mono">
                        {hook.script}
                      </code>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      onClick={() => setEditingHook(hook)}
                      className="rounded p-1.5 text-text-tertiary transition-colors hover:bg-gray-200 hover:text-text-primary"
                      title="Edit hook"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => deleteHook(hook.id)}
                      className="rounded p-1.5 text-text-tertiary transition-colors hover:bg-red-50 hover:text-red-500"
                      title="Delete hook"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}

            {/* Empty State */}
            {hooks.length === 0 && (
              <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-gray-300 py-12">
                <Webhook className="mb-3 h-10 w-10 text-text-tertiary" />
                <p className="mb-1 text-sm font-medium text-text-primary">No hooks configured</p>
                <p className="text-sm text-text-tertiary">
                  Create your first hook to automate workflows
                </p>
              </div>
            )}
          </div>

          {/* Add Hook Button */}
          <button
            onClick={() => setShowCreateModal(true)}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-gray-300 py-3 text-sm text-text-secondary transition-colors hover:border-gray-400 hover:text-text-primary"
          >
            <Plus className="h-4 w-4" />
            New Hook
          </button>
        </div>

        {/* Footer */}
        <div className="flex h-16 shrink-0 items-center justify-end gap-3 border-t border-border px-6">
          <button
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-sm font-medium text-text-secondary transition-colors hover:bg-gray-100 hover:text-text-primary"
          >
            Close
          </button>
        </div>
      </div>

      {/* Create Hook Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/30">
          <div className="w-[500px] max-w-[90vw] rounded-xl bg-bg-primary p-6 shadow-2xl">
            <div className="mb-6 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-text-primary">Create New Hook</h3>
              <button
                onClick={() => setShowCreateModal(false)}
                className="rounded-lg p-1 text-text-tertiary hover:bg-gray-200 hover:text-text-primary"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4">
              {/* Name */}
              <div>
                <label className="mb-1.5 block text-sm font-medium text-text-primary">
                  Hook Name
                </label>
                <input
                  type="text"
                  value={newHook.name}
                  onChange={(e) => setNewHook((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder="e.g., Auto-save chat"
                  className="w-full rounded-lg border border-border bg-bg-secondary px-3 py-2 text-sm text-text-primary outline-none focus:border-gray-400 focus:ring-1 focus:ring-gray-400"
                />
              </div>

              {/* Trigger Event */}
              <div>
                <label className="mb-1.5 block text-sm font-medium text-text-primary">
                  Trigger Event
                </label>
                <select
                  value={newHook.triggerEvent}
                  onChange={(e) =>
                    setNewHook((prev) => ({ ...prev, triggerEvent: e.target.value as TriggerEvent }))
                  }
                  className="w-full rounded-lg border border-border bg-bg-secondary px-3 py-2 text-sm text-text-primary outline-none focus:border-gray-400 focus:ring-1 focus:ring-gray-400"
                >
                  {Object.entries(triggerEventConfig).map(([key, config]) => (
                    <option key={key} value={key}>
                      {config.label}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-text-tertiary">
                  {triggerEventConfig[newHook.triggerEvent as TriggerEvent]?.description}
                </p>
              </div>

              {/* Description */}
              <div>
                <label className="mb-1.5 block text-sm font-medium text-text-primary">
                  Description
                </label>
                <input
                  type="text"
                  value={newHook.description}
                  onChange={(e) => setNewHook((prev) => ({ ...prev, description: e.target.value }))}
                  placeholder="Brief description of what this hook does"
                  className="w-full rounded-lg border border-border bg-bg-secondary px-3 py-2 text-sm text-text-primary outline-none focus:border-gray-400 focus:ring-1 focus:ring-gray-400"
                />
              </div>

              {/* Script */}
              <div>
                <label className="mb-1.5 block text-sm font-medium text-text-primary">
                  Script / Command
                </label>
                <textarea
                  value={newHook.script}
                  onChange={(e) => setNewHook((prev) => ({ ...prev, script: e.target.value }))}
                  placeholder="e.g., node scripts/my-hook.js"
                  rows={3}
                  className="w-full resize-none rounded-lg border border-border bg-bg-secondary px-3 py-2 font-mono text-sm text-text-primary outline-none focus:border-gray-400 focus:ring-1 focus:ring-gray-400"
                />
                <p className="mt-1 text-xs text-text-tertiary">
                  The command or script to execute when the hook triggers
                </p>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => setShowCreateModal(false)}
                className="rounded-lg px-4 py-2 text-sm font-medium text-text-secondary transition-colors hover:bg-gray-100 hover:text-text-primary"
              >
                Cancel
              </button>
              <button
                onClick={createHook}
                disabled={!newHook.name || !newHook.script}
                className="flex items-center gap-1.5 rounded-lg bg-black px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-gray-800 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                Create Hook
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Hook Modal */}
      {editingHook && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/30">
          <div className="w-[500px] max-w-[90vw] rounded-xl bg-bg-primary p-6 shadow-2xl">
            <div className="mb-6 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-text-primary">Edit Hook</h3>
              <button
                onClick={() => setEditingHook(null)}
                className="rounded-lg p-1 text-text-tertiary hover:bg-gray-200 hover:text-text-primary"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4">
              {/* Name */}
              <div>
                <label className="mb-1.5 block text-sm font-medium text-text-primary">
                  Hook Name
                </label>
                <input
                  type="text"
                  value={editingHook.name}
                  onChange={(e) =>
                    setEditingHook((prev) => prev ? { ...prev, name: e.target.value } : null)
                  }
                  placeholder="e.g., Auto-save chat"
                  className="w-full rounded-lg border border-border bg-bg-secondary px-3 py-2 text-sm text-text-primary outline-none focus:border-gray-400 focus:ring-1 focus:ring-gray-400"
                />
              </div>

              {/* Trigger Event */}
              <div>
                <label className="mb-1.5 block text-sm font-medium text-text-primary">
                  Trigger Event
                </label>
                <select
                  value={editingHook.triggerEvent}
                  onChange={(e) =>
                    setEditingHook((prev) =>
                      prev ? { ...prev, triggerEvent: e.target.value as TriggerEvent } : null
                    )
                  }
                  className="w-full rounded-lg border border-border bg-bg-secondary px-3 py-2 text-sm text-text-primary outline-none focus:border-gray-400 focus:ring-1 focus:ring-gray-400"
                >
                  {Object.entries(triggerEventConfig).map(([key, config]) => (
                    <option key={key} value={key}>
                      {config.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Description */}
              <div>
                <label className="mb-1.5 block text-sm font-medium text-text-primary">
                  Description
                </label>
                <input
                  type="text"
                  value={editingHook.description}
                  onChange={(e) =>
                    setEditingHook((prev) => prev ? { ...prev, description: e.target.value } : null)
                  }
                  placeholder="Brief description of what this hook does"
                  className="w-full rounded-lg border border-border bg-bg-secondary px-3 py-2 text-sm text-text-primary outline-none focus:border-gray-400 focus:ring-1 focus:ring-gray-400"
                />
              </div>

              {/* Script */}
              <div>
                <label className="mb-1.5 block text-sm font-medium text-text-primary">
                  Script / Command
                </label>
                <textarea
                  value={editingHook.script}
                  onChange={(e) =>
                    setEditingHook((prev) => prev ? { ...prev, script: e.target.value } : null)
                  }
                  placeholder="e.g., node scripts/my-hook.js"
                  rows={3}
                  className="w-full resize-none rounded-lg border border-border bg-bg-secondary px-3 py-2 font-mono text-sm text-text-primary outline-none focus:border-gray-400 focus:ring-1 focus:ring-gray-400"
                />
              </div>
            </div>

            {/* Modal Footer */}
            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => setEditingHook(null)}
                className="rounded-lg px-4 py-2 text-sm font-medium text-text-secondary transition-colors hover:bg-gray-100 hover:text-text-primary"
              >
                Cancel
              </button>
              <button
                onClick={updateHook}
                className="flex items-center gap-1.5 rounded-lg bg-black px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-gray-800"
              >
                <Check className="h-4 w-4" />
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
