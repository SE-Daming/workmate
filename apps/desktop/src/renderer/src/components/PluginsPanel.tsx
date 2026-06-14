import { useState } from "react";
import {
  X,
  Puzzle,
  ToggleLeft,
  ToggleRight,
  Download,
  Settings2,
  ChevronRight,
  FileUp,
  ExternalLink,
  Power,
  PowerOff,
} from "lucide-react";

// Plugin interface
interface Plugin {
  id: string;
  name: string;
  description: string;
  version: string;
  author: string;
  icon: string;
  enabled: boolean;
  installed: boolean;
  config?: {
    [key: string]: {
      type: "text" | "boolean" | "select";
      label: string;
      value: string | boolean;
      options?: string[];
    };
  };
}

// Mock plugin data
const mockPlugins: Plugin[] = [
  {
    id: "telegram-bot",
    name: "Telegram Bot",
    description: "Send and receive Telegram messages through your Workmate assistant. Supports inline queries, channel management, and message formatting.",
    version: "1.2.0",
    author: "Workmate Team",
    icon: "📱",
    enabled: true,
    installed: true,
    config: {
      botToken: {
        type: "text",
        label: "Bot Token",
        value: "123456789:ABCdefGHIjklMNOpqrSTUvwxYZ",
      },
      webhookUrl: {
        type: "text",
        label: "Webhook URL",
        value: "",
      },
      autoReply: {
        type: "boolean",
        label: "Auto Reply",
        value: true,
      },
    },
  },
  {
    id: "slack-integration",
    name: "Slack Integration",
    description: "Slack workspace integration for seamless team communication. Features include channel monitoring, slash commands, and webhook support.",
    version: "1.0.3",
    author: "Workmate Team",
    icon: "💬",
    enabled: true,
    installed: true,
    config: {
      workspaceUrl: {
        type: "text",
        label: "Workspace URL",
        value: "https://workmate.slack.com",
      },
      botToken: {
        type: "text",
        label: "Bot User OAuth Token",
        value: "xoxb-...",
      },
      defaultChannel: {
        type: "text",
        label: "Default Channel",
        value: "#general",
      },
    },
  },
  {
    id: "wechat-bridge",
    name: "WeChat Bridge",
    description: "WeChat message bridge for personal and enterprise accounts. Enables message forwarding, auto-replies, and contact sync.",
    version: "0.9.0",
    author: "Community",
    icon: "🟢",
    enabled: false,
    installed: true,
    config: {
      corpId: {
        type: "text",
        label: "Corp ID",
        value: "",
      },
      agentId: {
        type: "text",
        label: "Agent ID",
        value: "",
      },
      secret: {
        type: "text",
        label: "Secret",
        value: "",
      },
    },
  },
  {
    id: "discord-bot",
    name: "Discord Bot",
    description: "Discord server integration with full bot capabilities. Manage servers, channels, and interact with users through Discord API.",
    version: "1.1.0",
    author: "Community",
    icon: "🎮",
    enabled: false,
    installed: true,
    config: {
      botToken: {
        type: "text",
        label: "Bot Token",
        value: "",
      },
      guildId: {
        type: "text",
        label: "Guild ID (Optional)",
        value: "",
      },
      prefix: {
        type: "text",
        label: "Command Prefix",
        value: "!",
      },
    },
  },
];

interface PluginsPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

export function PluginsPanel({ isOpen, onClose }: PluginsPanelProps) {
  const [plugins, setPlugins] = useState<Plugin[]>(mockPlugins);
  const [selectedPlugin, setSelectedPlugin] = useState<Plugin | null>(null);
  const [showInstallModal, setShowInstallModal] = useState(false);

  // Toggle plugin enabled status
  const togglePlugin = (pluginId: string) => {
    setPlugins((prev) =>
      prev.map((p) =>
        p.id === pluginId ? { ...p, enabled: !p.enabled } : p
      )
    );
    // Update selected plugin if it's the one being toggled
    setSelectedPlugin((prev) =>
      prev?.id === pluginId ? { ...prev, enabled: !prev.enabled } : prev
    );
  };

  // Update plugin config
  const updatePluginConfig = (
    pluginId: string,
    configKey: string,
    value: string | boolean
  ) => {
    setPlugins((prev) =>
      prev.map((p) => {
        if (p.id !== pluginId || !p.config) return p;
        return {
          ...p,
          config: {
            ...p.config,
            [configKey]: {
              ...p.config[configKey],
              value,
            },
          },
        };
      })
    );
    setSelectedPlugin((prev) => {
      if (!prev || prev.id !== pluginId || !prev.config) return prev;
      return {
        ...prev,
        config: {
          ...prev.config,
          [configKey]: {
            ...prev.config[configKey],
            value,
          },
        },
      };
    });
  };

  // Get enabled count
  const enabledCount = plugins.filter((p) => p.enabled).length;

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="flex h-[85vh] w-[1000px] max-w-[95vw] overflow-hidden rounded-xl bg-bg-primary shadow-2xl">
        {/* Left Panel - Plugin List */}
        <div className="flex w-80 shrink-0 flex-col border-r border-border bg-bg-secondary">
          {/* Header */}
          <div className="flex h-14 items-center justify-between px-4">
            <div className="flex items-center gap-2">
              <Puzzle className="h-5 w-5 text-text-primary" />
              <h2 className="text-lg font-semibold text-text-primary">Plugins</h2>
            </div>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-text-tertiary transition-colors hover:bg-gray-200 hover:text-text-primary"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Install Button */}
          <div className="px-4 pb-3">
            <button
              onClick={() => setShowInstallModal(true)}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-black px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-gray-800"
            >
              <Download className="h-4 w-4" />
              <span>Install Plugin</span>
            </button>
          </div>

          {/* Stats */}
          <div className="px-4 pb-3">
            <div className="flex items-center justify-between rounded-lg bg-bg-tertiary px-3 py-2 text-sm">
              <span className="text-text-secondary">Enabled</span>
              <span className="font-medium text-text-primary">
                {enabledCount} / {plugins.length}
              </span>
            </div>
          </div>

          {/* Plugin List */}
          <div className="flex-1 overflow-y-auto px-2">
            <div className="space-y-1">
              {plugins.map((plugin) => (
                <button
                  key={plugin.id}
                  onClick={() => setSelectedPlugin(plugin)}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left transition-colors ${
                    selectedPlugin?.id === plugin.id
                      ? "bg-gray-200 text-text-primary"
                      : "text-text-secondary hover:bg-gray-100 hover:text-text-primary"
                  }`}
                >
                  {/* Icon */}
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-bg-tertiary text-lg">
                    {plugin.icon}
                  </div>

                  {/* Info */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-medium">{plugin.name}</span>
                      {plugin.enabled && (
                        <span className="h-2 w-2 rounded-full bg-green-500" />
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-text-tertiary">
                      <span>v{plugin.version}</span>
                      <span>•</span>
                      <span>{plugin.enabled ? "Enabled" : "Disabled"}</span>
                    </div>
                  </div>

                  {/* Toggle */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      togglePlugin(plugin.id);
                    }}
                    className="shrink-0"
                  >
                    {plugin.enabled ? (
                      <ToggleRight className="h-6 w-6 text-green-500" />
                    ) : (
                      <ToggleLeft className="h-6 w-6 text-text-tertiary" />
                    )}
                  </button>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Panel - Plugin Details */}
        <div className="flex flex-1 flex-col">
          {selectedPlugin ? (
            <>
              {/* Detail Header */}
              <div className="flex h-14 items-center justify-between border-b border-border px-6">
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-bg-secondary text-base">
                    {selectedPlugin.icon}
                  </div>
                  <div>
                    <h3 className="font-medium text-text-primary">
                      {selectedPlugin.name}
                    </h3>
                    <p className="text-xs text-text-tertiary">
                      v{selectedPlugin.version} • {selectedPlugin.author}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => togglePlugin(selectedPlugin.id)}
                    className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                      selectedPlugin.enabled
                        ? "bg-gray-100 text-text-secondary hover:bg-gray-200"
                        : "bg-green-500 text-white hover:bg-green-600"
                    }`}
                  >
                    {selectedPlugin.enabled ? (
                      <>
                        <PowerOff className="h-4 w-4" />
                        <span>Disable</span>
                      </>
                    ) : (
                      <>
                        <Power className="h-4 w-4" />
                        <span>Enable</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Detail Content */}
              <div className="flex-1 overflow-y-auto p-6">
                <div className="max-w-2xl space-y-6">
                  {/* Description */}
                  <div>
                    <h4 className="mb-2 text-sm font-medium text-text-primary">
                      Description
                    </h4>
                    <p className="text-sm leading-relaxed text-text-secondary">
                      {selectedPlugin.description}
                    </p>
                  </div>

                  {/* Info */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="rounded-lg border border-border bg-bg-secondary p-4">
                      <div className="text-xs text-text-tertiary">Version</div>
                      <div className="mt-1 font-medium text-text-primary">
                        {selectedPlugin.version}
                      </div>
                    </div>
                    <div className="rounded-lg border border-border bg-bg-secondary p-4">
                      <div className="text-xs text-text-tertiary">Author</div>
                      <div className="mt-1 font-medium text-text-primary">
                        {selectedPlugin.author}
                      </div>
                    </div>
                    <div className="rounded-lg border border-border bg-bg-secondary p-4">
                      <div className="text-xs text-text-tertiary">Status</div>
                      <div className="mt-1 flex items-center gap-2">
                        <span
                          className={`h-2 w-2 rounded-full ${
                            selectedPlugin.enabled ? "bg-green-500" : "bg-gray-400"
                          }`}
                        />
                        <span className="font-medium text-text-primary">
                          {selectedPlugin.enabled ? "Active" : "Inactive"}
                        </span>
                      </div>
                    </div>
                    <div className="rounded-lg border border-border bg-bg-secondary p-4">
                      <div className="text-xs text-text-tertiary">Plugin ID</div>
                      <div className="mt-1 font-mono text-sm text-text-primary">
                        {selectedPlugin.id}
                      </div>
                    </div>
                  </div>

                  {/* Configuration */}
                  {selectedPlugin.config && (
                    <div>
                      <h4 className="mb-3 flex items-center gap-2 text-sm font-medium text-text-primary">
                        <Settings2 className="h-4 w-4" />
                        Configuration
                      </h4>
                      <div className="space-y-4 rounded-lg border border-border bg-bg-secondary p-4">
                        {Object.entries(selectedPlugin.config).map(([key, config]) => (
                          <div key={key}>
                            <label className="mb-1.5 block text-sm text-text-secondary">
                              {config.label}
                            </label>
                            {config.type === "text" && (
                              <input
                                type="text"
                                value={config.value as string}
                                onChange={(e) =>
                                  updatePluginConfig(
                                    selectedPlugin.id,
                                    key,
                                    e.target.value
                                  )
                                }
                                placeholder={`Enter ${config.label.toLowerCase()}`}
                                className="w-full rounded-lg border border-border bg-bg-tertiary px-3 py-2 text-sm text-text-primary outline-none focus:border-gray-400 focus:ring-1 focus:ring-gray-400"
                              />
                            )}
                            {config.type === "boolean" && (
                              <button
                                onClick={() =>
                                  updatePluginConfig(
                                    selectedPlugin.id,
                                    key,
                                    !config.value
                                  )
                                }
                                className="flex items-center gap-2"
                              >
                                {config.value ? (
                                  <ToggleRight className="h-6 w-6 text-green-500" />
                                ) : (
                                  <ToggleLeft className="h-6 w-6 text-text-tertiary" />
                                )}
                                <span className="text-sm text-text-primary">
                                  {config.value ? "Enabled" : "Disabled"}
                                </span>
                              </button>
                            )}
                            {config.type === "select" && config.options && (
                              <select
                                value={config.value as string}
                                onChange={(e) =>
                                  updatePluginConfig(
                                    selectedPlugin.id,
                                    key,
                                    e.target.value
                                  )
                                }
                                className="w-full rounded-lg border border-border bg-bg-tertiary px-3 py-2 text-sm text-text-primary outline-none focus:border-gray-400 focus:ring-1 focus:ring-gray-400"
                              >
                                {config.options.map((option) => (
                                  <option key={option} value={option}>
                                    {option}
                                  </option>
                                ))}
                              </select>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex gap-3">
                    <button className="flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium text-text-secondary transition-colors hover:bg-gray-50">
                      <ExternalLink className="h-4 w-4" />
                      <span>View Documentation</span>
                    </button>
                    <button className="flex items-center gap-2 rounded-lg border border-red-200 px-4 py-2 text-sm font-medium text-red-600 transition-colors hover:bg-red-50">
                      <X className="h-4 w-4" />
                      <span>Uninstall</span>
                    </button>
                  </div>
                </div>
              </div>
            </>
          ) : (
            // Empty State
            <div className="flex flex-1 flex-col items-center justify-center text-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-bg-secondary">
                <Puzzle className="h-8 w-8 text-text-tertiary" />
              </div>
              <h3 className="mb-2 text-lg font-medium text-text-primary">
                Select a Plugin
              </h3>
              <p className="max-w-sm text-sm text-text-secondary">
                Choose a plugin from the list to view its details and configuration
                options.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Install Modal */}
      {showInstallModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/30">
          <div className="w-[480px] rounded-xl bg-bg-primary p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-text-primary">
                Install Plugin
              </h3>
              <button
                onClick={() => setShowInstallModal(false)}
                className="rounded-lg p-1 text-text-tertiary transition-colors hover:bg-gray-100 hover:text-text-primary"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4">
              {/* Coming Soon Notice */}
              <div className="rounded-lg bg-blue-50 p-4">
                <p className="text-sm text-blue-700">
                  <strong>Phase 2:</strong> Plugin marketplace coming soon! You'll be
                  able to browse and install plugins from the official registry.
                </p>
              </div>

              {/* Local Install */}
              <div>
                <label className="mb-2 block text-sm font-medium text-text-primary">
                  Install from Local Path
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="/path/to/plugin"
                    className="flex-1 rounded-lg border border-border bg-bg-tertiary px-3 py-2 text-sm text-text-primary outline-none focus:border-gray-400 focus:ring-1 focus:ring-gray-400"
                  />
                  <button className="flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium text-text-secondary transition-colors hover:bg-gray-50">
                    <FileUp className="h-4 w-4" />
                    <span>Browse</span>
                  </button>
                </div>
                <p className="mt-2 text-xs text-text-tertiary">
                  Select a plugin directory containing a valid plugin.json file.
                </p>
              </div>

              {/* Actions */}
              <div className="flex justify-end gap-3 pt-2">
                <button
                  onClick={() => setShowInstallModal(false)}
                  className="rounded-lg px-4 py-2 text-sm font-medium text-text-secondary transition-colors hover:bg-gray-100"
                >
                  Cancel
                </button>
                <button
                  disabled
                  className="flex items-center gap-2 rounded-lg bg-black px-4 py-2 text-sm font-medium text-white opacity-50"
                >
                  <Download className="h-4 w-4" />
                  <span>Install</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
