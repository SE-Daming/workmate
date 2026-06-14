import { useState, useEffect } from "react";
import {
  X,
  Key,
  Cpu,
  Palette,
  Globe,
  Shield,
  Info,
  ChevronRight,
  Eye,
  EyeOff,
  Check,
  Monitor,
  Sun,
  Moon,
  Plus,
  Trash2,
  Link,
} from "lucide-react";
import { useSettings, type ProviderConfig, type ProviderModel } from "../contexts/SettingsContext";

// Settings sections
const sections = [
  { id: "providers", icon: Key, label: "Providers" },
  { id: "model", icon: Cpu, label: "Model" },
  { id: "theme", icon: Palette, label: "Theme" },
  { id: "language", icon: Globe, label: "Language" },
  { id: "permissions", icon: Shield, label: "Permissions" },
  { id: "about", icon: Info, label: "About" },
];

// Permission levels
const permissionLevels = [
  { id: "ask", label: "Ask for permission", description: "Prompt before any tool execution" },
  { id: "allow-read", label: "Allow read-only", description: "Auto-approve read operations, ask for writes" },
  { id: "allow-all", label: "Allow all", description: "Auto-approve all tool executions" },
];

// Theme options
const themeOptions = [
  { id: "system", icon: Monitor, label: "System" },
  { id: "light", icon: Sun, label: "Light" },
  { id: "dark", icon: Moon, label: "Dark" },
];

// Language options
const languageOptions = [
  { id: "zh-CN", label: "中文", nativeName: "简体中文" },
  { id: "en-US", label: "English", nativeName: "English (US)" },
];

// API type options
const apiTypes = [
  { id: "anthropic-messages", label: "Anthropic Messages", description: "Native Anthropic Claude API" },
  { id: "openai-completions", label: "OpenAI Completions", description: "OpenAI-compatible chat completions API" },
];

interface SettingsProps {
  isOpen: boolean;
  onClose: () => void;
}

export function Settings({ isOpen, onClose }: SettingsProps) {
  const { settings, updateSettings, getAllModels } = useSettings();
  const [activeSection, setActiveSection] = useState("providers");
  const [showApiKey, setShowApiKey] = useState<Record<string, boolean>>({});
  const [saved, setSaved] = useState(false);
  const [localSettings, setLocalSettings] = useState(settings);

  // Add model dialog state
  const [addModelDialog, setAddModelDialog] = useState<{ providerId: string } | null>(null);
  const [newModelId, setNewModelId] = useState("");
  const [newModelName, setNewModelName] = useState("");

  // Sync local settings with context when settings change
  useEffect(() => {
    setLocalSettings(settings);
  }, [settings]);

  // Update local settings
  const updateLocalSettings = (updates: Partial<typeof settings>) => {
    setLocalSettings((prev) => ({ ...prev, ...updates }));
  };

  // Update provider
  const updateProvider = (id: string, updates: Partial<ProviderConfig>) => {
    setLocalSettings((prev) => ({
      ...prev,
      providers: prev.providers.map((p) => (p.id === id ? { ...p, ...updates } : p)),
    }));
  };

  // Add custom provider
  const addCustomProvider = () => {
    const newProvider: ProviderConfig = {
      id: `custom-${Date.now()}`,
      name: "Custom Provider",
      baseUrl: "",
      apiKey: "",
      api: "openai-completions",
      isActive: false,
      models: [],
    };
    setLocalSettings((prev) => ({
      ...prev,
      providers: [...prev.providers, newProvider],
    }));
  };

  // Remove provider
  const removeProvider = (id: string) => {
    // Don't allow removing built-in providers
    if (["anthropic", "openai", "deepseek", "openai-compatible"].includes(id)) {
      return;
    }
    setLocalSettings((prev) => ({
      ...prev,
      providers: prev.providers.filter((p) => p.id !== id),
    }));
  };

  // Add model to provider
  const addModelToProvider = (providerId: string) => {
    setAddModelDialog({ providerId });
    setNewModelId("");
    setNewModelName("");
  };

  // Confirm add model
  const confirmAddModel = () => {
    if (!addModelDialog || !newModelId.trim()) return;

    const modelId = newModelId.trim();
    const modelName = newModelName.trim() || modelId;

    setLocalSettings((prev) => ({
      ...prev,
      providers: prev.providers.map((p) => {
        if (p.id === addModelDialog.providerId) {
          const newModel: ProviderModel = {
            id: modelId,
            name: modelName,
          };
          return { ...p, models: [...p.models, newModel] };
        }
        return p;
      }),
    }));

    setAddModelDialog(null);
    setNewModelId("");
    setNewModelName("");
  };

  // Remove model from provider
  const removeModelFromProvider = (providerId: string, modelId: string) => {
    setLocalSettings((prev) => ({
      ...prev,
      providers: prev.providers.map((p) => {
        if (p.id === providerId) {
          return { ...p, models: p.models.filter((m) => m.id !== modelId) };
        }
        return p;
      }),
    }));
  };

  // Save settings
  const saveSettings = () => {
    updateSettings(localSettings);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  // Get all models for selection
  const allModels = getAllModels();

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="flex h-[80vh] w-[900px] max-w-[95vw] overflow-hidden rounded-xl bg-bg-primary shadow-2xl">
        {/* Left Navigation */}
        <nav className="w-52 shrink-0 border-r border-border bg-bg-secondary">
          <div className="flex h-14 items-center justify-between px-4">
            <h2 className="text-lg font-semibold text-text-primary">Settings</h2>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-text-tertiary transition-colors hover:bg-gray-200 hover:text-text-primary"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="p-2">
            {sections.map((section) => (
              <button
                key={section.id}
                onClick={() => setActiveSection(section.id)}
                className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                  activeSection === section.id
                    ? "bg-gray-200 text-text-primary"
                    : "text-text-secondary hover:bg-gray-100 hover:text-text-primary"
                }`}
              >
                <section.icon className="h-4 w-4 shrink-0" />
                <span>{section.label}</span>
              </button>
            ))}
          </div>
        </nav>

        {/* Right Content */}
        <div className="flex flex-1 flex-col">
          {/* Content Header */}
          <div className="flex h-14 items-center justify-between border-b border-border px-6">
            <h3 className="text-base font-medium text-text-primary">
              {sections.find((s) => s.id === activeSection)?.label}
            </h3>
            {saved && (
              <div className="flex items-center gap-1.5 text-sm text-success">
                <Check className="h-4 w-4" />
                <span>Saved</span>
              </div>
            )}
          </div>

          {/* Content Body */}
          <div className="flex-1 overflow-y-auto p-6">
            {/* Providers Section */}
            {activeSection === "providers" && (
              <div className="space-y-6">
                <div className="max-w-2xl">
                  <p className="mb-6 text-sm text-text-secondary">
                    Configure your AI service providers. Each provider has its own API key and base URL.
                    Select the provider you want to use by configuring its API key.
                  </p>

                  <div className="space-y-4">
                    {localSettings.providers.map((provider) => (
                      <div
                        key={provider.id}
                        className="rounded-lg border border-border bg-bg-secondary p-4"
                      >
                        {/* Provider Header */}
                        <div className="mb-4 flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-text-primary">{provider.name}</span>
                            {provider.apiKey && (
                              <span className="rounded bg-green-100 px-2 py-0.5 text-xs text-green-700">
                                Configured
                              </span>
                            )}
                            {localSettings.model.startsWith(`${provider.id}/`) && (
                              <span className="rounded bg-blue-100 px-2 py-0.5 text-xs text-blue-700">
                                Active
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            {provider.models.length > 0 && provider.apiKey && (
                              <button
                                onClick={() => updateLocalSettings({ model: `${provider.id}/${provider.models[0].id}` })}
                                className="rounded px-2 py-1 text-xs text-text-secondary hover:bg-gray-200 hover:text-text-primary"
                              >
                                Use
                              </button>
                            )}
                            {!["anthropic", "openai", "deepseek", "openai-compatible"].includes(provider.id) && (
                              <button
                                onClick={() => removeProvider(provider.id)}
                                className="rounded p-1 text-text-tertiary hover:bg-gray-200 hover:text-red-500"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* API Key */}
                        <div className="mb-3">
                          <label className="mb-1.5 block text-sm text-text-secondary">API Key</label>
                          <div className="relative">
                            <input
                              type={showApiKey[provider.id] ? "text" : "password"}
                              value={provider.apiKey}
                              onChange={(e) => updateProvider(provider.id, { apiKey: e.target.value })}
                              placeholder="sk-..."
                              className="w-full rounded-lg border border-border bg-bg-tertiary px-3 py-2 pr-10 text-sm text-text-primary outline-none focus:border-gray-400 focus:ring-1 focus:ring-gray-400"
                            />
                            <button
                              type="button"
                              onClick={() => setShowApiKey((prev) => ({ ...prev, [provider.id]: !prev[provider.id] }))}
                              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-text-tertiary hover:text-text-primary"
                            >
                              {showApiKey[provider.id] ? (
                                <EyeOff className="h-4 w-4" />
                              ) : (
                                <Eye className="h-4 w-4" />
                              )}
                            </button>
                          </div>
                        </div>

                        {/* Base URL */}
                        <div className="mb-3">
                          <label className="mb-1.5 flex items-center gap-1 text-sm text-text-secondary">
                            <Link className="h-3 w-3" />
                            Base URL
                          </label>
                          <input
                            type="text"
                            value={provider.baseUrl}
                            onChange={(e) => updateProvider(provider.id, { baseUrl: e.target.value })}
                            placeholder={provider.id === "anthropic" ? "https://api.anthropic.com" : "https://api.example.com/v1"}
                            className="w-full rounded-lg border border-border bg-bg-tertiary px-3 py-2 text-sm text-text-primary outline-none focus:border-gray-400 focus:ring-1 focus:ring-gray-400"
                          />
                        </div>

                        {/* API Type */}
                        <div className="mb-3">
                          <label className="mb-1.5 block text-sm text-text-secondary">API Type</label>
                          <select
                            value={provider.api}
                            onChange={(e) => updateProvider(provider.id, { api: e.target.value as "anthropic-messages" | "openai-completions" })}
                            className="w-full rounded-lg border border-border bg-bg-tertiary px-3 py-2 text-sm text-text-primary outline-none focus:border-gray-400 focus:ring-1 focus:ring-gray-400"
                          >
                            {apiTypes.map((type) => (
                              <option key={type.id} value={type.id}>
                                {type.label}
                              </option>
                            ))}
                          </select>
                          <p className="mt-1 text-xs text-text-tertiary">
                            {apiTypes.find((t) => t.id === provider.api)?.description}
                          </p>
                        </div>

                        {/* Models */}
                        <div>
                          <div className="mb-2 flex items-center justify-between">
                            <label className="text-sm text-text-secondary">Models</label>
                            <button
                              onClick={() => addModelToProvider(provider.id)}
                              className="rounded px-2 py-1 text-xs text-text-tertiary hover:bg-gray-200 hover:text-text-primary"
                            >
                              + Add Model
                            </button>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {provider.models.map((model) => (
                              <div
                                key={model.id}
                                className="flex items-center gap-1 rounded-full bg-gray-100 px-3 py-1 text-xs text-text-secondary"
                              >
                                <span>{model.name}</span>
                                <button
                                  onClick={() => removeModelFromProvider(provider.id, model.id)}
                                  className="rounded-full p-0.5 hover:bg-gray-200"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </div>
                            ))}
                            {provider.models.length === 0 && (
                              <span className="text-xs text-text-tertiary">No models configured</span>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}

                    {/* Add Custom Provider Button */}
                    <button
                      onClick={addCustomProvider}
                      className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-gray-300 py-3 text-sm text-text-secondary transition-colors hover:border-gray-400 hover:text-text-primary"
                    >
                      <Plus className="h-4 w-4" />
                      Add Custom Provider
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Model Section */}
            {activeSection === "model" && (
              <div className="space-y-6">
                <div className="max-w-2xl">
                  <p className="mb-6 text-sm text-text-secondary">
                    Choose which model to use for conversations. Select a model from any configured provider.
                  </p>

                  {/* Model Selection */}
                  <div className="mb-6 space-y-4">
                    {localSettings.providers.map((provider) => (
                      <div key={provider.id} className="rounded-lg border border-border p-4">
                        <div className="mb-3 flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <h4 className="text-sm font-medium text-text-primary">{provider.name}</h4>
                            {provider.apiKey ? (
                              <span className="rounded bg-green-100 px-2 py-0.5 text-xs text-green-700">
                                Ready
                              </span>
                            ) : (
                              <span className="rounded bg-gray-100 px-2 py-0.5 text-xs text-gray-500">
                                Not configured
                              </span>
                            )}
                          </div>
                          {!provider.apiKey && (
                            <button
                              onClick={() => setActiveSection("providers")}
                              className="text-xs text-blue-600 hover:underline"
                            >
                              Configure
                            </button>
                          )}
                        </div>
                        <div className="space-y-2">
                          {provider.models.length > 0 ? (
                            provider.models.map((model) => {
                              const modelRef = `${provider.id}/${model.id}`;
                              const isSelected = localSettings.model === modelRef;
                              return (
                                <button
                                  key={modelRef}
                                  onClick={() => updateLocalSettings({ model: modelRef })}
                                  disabled={!provider.apiKey}
                                  className={`flex w-full items-center justify-between rounded-lg border p-3 text-left transition-colors ${
                                    isSelected
                                      ? "border-black bg-gray-50"
                                      : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
                                  } ${!provider.apiKey ? "opacity-50 cursor-not-allowed" : ""}`}
                                >
                                  <div>
                                    <div className="font-medium text-text-primary">{model.name}</div>
                                    {model.description && (
                                      <div className="text-sm text-text-tertiary">{model.description}</div>
                                    )}
                                  </div>
                                  {isSelected && (
                                    <div className="flex h-5 w-5 items-center justify-center rounded-full bg-black">
                                      <Check className="h-3 w-3 text-white" />
                                    </div>
                                  )}
                                </button>
                              );
                            })
                          ) : (
                            <div className="text-sm text-text-tertiary py-2">
                              No models configured.{" "}
                              <button
                                onClick={() => setActiveSection("providers")}
                                className="text-blue-600 hover:underline"
                              >
                                Add models in Providers
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Current Selection */}
                  <div className="rounded-lg border border-border bg-bg-secondary p-4">
                    <div className="text-sm font-medium text-text-primary">Current Model</div>
                    <div className="mt-1 text-sm text-text-secondary">
                      {localSettings.model}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Theme Section */}
            {activeSection === "theme" && (
              <div className="space-y-6">
                <div className="max-w-xl">
                  <p className="mb-6 text-sm text-text-secondary">
                    Customize the appearance of the application.
                  </p>
                  <div className="flex gap-3">
                    {themeOptions.map((theme) => (
                      <button
                        key={theme.id}
                        onClick={() => updateLocalSettings({ theme: theme.id as "system" | "light" | "dark" })}
                        className={`flex flex-1 flex-col items-center gap-2 rounded-lg border p-4 transition-colors ${
                          localSettings.theme === theme.id
                            ? "border-black bg-gray-50"
                            : "border-border hover:border-gray-300 hover:bg-gray-50"
                        }`}
                      >
                        <theme.icon className="h-6 w-6 text-text-primary" />
                        <span className="text-sm font-medium text-text-primary">{theme.label}</span>
                        {localSettings.theme === theme.id && (
                          <div className="flex h-4 w-4 items-center justify-center rounded-full bg-black">
                            <Check className="h-2.5 w-2.5 text-white" />
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Language Section */}
            {activeSection === "language" && (
              <div className="space-y-6">
                <div className="max-w-xl">
                  <p className="mb-6 text-sm text-text-secondary">
                    Select your preferred language for the interface.
                  </p>
                  <div className="space-y-2">
                    {languageOptions.map((lang) => (
                      <button
                        key={lang.id}
                        onClick={() => updateLocalSettings({ language: lang.id })}
                        className={`flex w-full items-center justify-between rounded-lg border p-4 text-left transition-colors ${
                          localSettings.language === lang.id
                            ? "border-black bg-gray-50"
                            : "border-border hover:border-gray-300 hover:bg-gray-50"
                        }`}
                      >
                        <div>
                          <div className="font-medium text-text-primary">{lang.nativeName}</div>
                          <div className="text-sm text-text-tertiary">{lang.label}</div>
                        </div>
                        {localSettings.language === lang.id && (
                          <div className="flex h-5 w-5 items-center justify-center rounded-full bg-black">
                            <Check className="h-3 w-3 text-white" />
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Permissions Section */}
            {activeSection === "permissions" && (
              <div className="space-y-6">
                <div className="max-w-xl">
                  <p className="mb-6 text-sm text-text-secondary">
                    Configure how Workmate handles tool execution permissions. This affects file
                    operations, shell commands, and other potentially sensitive actions.
                  </p>
                  <div className="space-y-2">
                    {permissionLevels.map((level) => (
                      <button
                        key={level.id}
                        onClick={() => updateLocalSettings({ permissions: level.id as "ask" | "allow-read" | "allow-all" })}
                        className={`flex w-full items-center justify-between rounded-lg border p-4 text-left transition-colors ${
                          localSettings.permissions === level.id
                            ? "border-black bg-gray-50"
                            : "border-border hover:border-gray-300 hover:bg-gray-50"
                        }`}
                      >
                        <div>
                          <div className="font-medium text-text-primary">{level.label}</div>
                          <div className="text-sm text-text-tertiary">{level.description}</div>
                        </div>
                        {localSettings.permissions === level.id && (
                          <div className="flex h-5 w-5 items-center justify-center rounded-full bg-black">
                            <Check className="h-3 w-3 text-white" />
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                  <div className="mt-4 rounded-lg bg-yellow-50 p-4">
                    <p className="text-sm text-yellow-800">
                      <strong>Note:</strong> "Allow all" mode can be risky. Workmate may modify or
                      delete files without confirmation.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* About Section */}
            {activeSection === "about" && (
              <div className="space-y-6">
                <div className="max-w-xl">
                  <div className="mb-8 flex items-center gap-4">
                    <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-black">
                      <span className="text-2xl font-bold text-white">W</span>
                    </div>
                    <div>
                      <h4 className="text-xl font-semibold text-text-primary">Workmate</h4>
                      <p className="text-sm text-text-tertiary">Version 0.1.0</p>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="rounded-lg border border-border p-4">
                      <div className="mb-1 text-sm font-medium text-text-primary">Built with</div>
                      <div className="text-sm text-text-secondary">
                        Electron, React, TypeScript, Tailwind CSS
                      </div>
                    </div>

                    <div className="rounded-lg border border-border p-4">
                      <div className="mb-1 text-sm font-medium text-text-primary">Repository</div>
                      <a
                        href="https://github.com/workmate/workmate"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 text-sm text-blue-600 hover:underline"
                      >
                        github.com/workmate/workmate
                        <ChevronRight className="h-4 w-4" />
                      </a>
                    </div>

                    <div className="rounded-lg border border-border p-4">
                      <div className="mb-1 text-sm font-medium text-text-primary">License</div>
                      <div className="text-sm text-text-secondary">MIT License</div>
                    </div>
                  </div>

                  <div className="mt-8">
                    <button className="rounded-lg bg-black px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-gray-800">
                      Check for Updates
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex h-16 items-center justify-end gap-3 border-t border-border px-6">
            <button
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-sm font-medium text-text-secondary transition-colors hover:bg-gray-100 hover:text-text-primary"
            >
              Cancel
            </button>
            <button
              onClick={() => {
                saveSettings();
                setTimeout(onClose, 500);
              }}
              className="rounded-lg bg-black px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-gray-800"
            >
              Save Changes
            </button>
          </div>
        </div>
      </div>

      {/* Add Model Dialog */}
      {addModelDialog && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50">
          <div className="w-[400px] rounded-xl bg-bg-primary p-6 shadow-2xl">
            <h3 className="mb-4 text-lg font-semibold text-text-primary">Add Model</h3>

            <div className="mb-4">
              <label className="mb-1.5 block text-sm text-text-secondary">Model ID</label>
              <input
                type="text"
                value={newModelId}
                onChange={(e) => setNewModelId(e.target.value)}
                placeholder="e.g., gpt-4, deepseek-chat"
                autoFocus
                className="w-full rounded-lg border border-border bg-bg-tertiary px-3 py-2 text-sm text-text-primary outline-none focus:border-gray-400 focus:ring-1 focus:ring-gray-400"
              />
            </div>

            <div className="mb-6">
              <label className="mb-1.5 block text-sm text-text-secondary">Display Name</label>
              <input
                type="text"
                value={newModelName}
                onChange={(e) => setNewModelName(e.target.value)}
                placeholder={newModelId || "Model name"}
                className="w-full rounded-lg border border-border bg-bg-tertiary px-3 py-2 text-sm text-text-primary outline-none focus:border-gray-400 focus:ring-1 focus:ring-gray-400"
              />
            </div>

            <div className="flex justify-end gap-3">
              <button
                onClick={() => setAddModelDialog(null)}
                className="rounded-lg px-4 py-2 text-sm font-medium text-text-secondary transition-colors hover:bg-gray-100 hover:text-text-primary"
              >
                Cancel
              </button>
              <button
                onClick={confirmAddModel}
                disabled={!newModelId.trim()}
                className="rounded-lg bg-black px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-gray-800 disabled:opacity-50"
              >
                Add
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
