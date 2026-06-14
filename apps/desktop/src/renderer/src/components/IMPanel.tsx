import { useState } from "react";
import {
  X,
  MessageCircle,
  Link,
  Unlink,
  QrCode,
  Plus,
  Check,
  ChevronRight,
  Settings,
  RefreshCw,
  Filter,
  Clock,
  Hash,
  AtSign,
  Bell,
  BellOff,
  Trash2,
} from "lucide-react";

// IM Platform type
interface IMPlatform {
  id: string;
  name: string;
  icon: string;
  status: "connected" | "disconnected" | "not_configured";
  account?: string;
  lastSync?: string;
  channels?: IMChannel[];
}

// IM Channel type
interface IMChannel {
  id: string;
  name: string;
  type: "channel" | "group" | "dm";
  syncEnabled: boolean;
  lastMessage?: string;
  lastMessageTime?: string;
}

// Mock data for UI prototype
const mockPlatforms: IMPlatform[] = [
  {
    id: "telegram",
    name: "Telegram",
    icon: "📱",
    status: "connected",
    account: "@workmate_bot",
    lastSync: "2 minutes ago",
    channels: [
      { id: "tg-1", name: "General", type: "group", syncEnabled: true, lastMessage: "New update available!", lastMessageTime: "2m ago" },
      { id: "tg-2", name: "Support", type: "group", syncEnabled: true, lastMessage: "Thanks for the help", lastMessageTime: "1h ago" },
      { id: "tg-3", name: "Announcements", type: "channel", syncEnabled: false, lastMessage: "Version 2.0 released", lastMessageTime: "3d ago" },
    ],
  },
  {
    id: "slack",
    name: "Slack",
    icon: "💼",
    status: "connected",
    account: "#general",
    lastSync: "5 minutes ago",
    channels: [
      { id: "sl-1", name: "#general", type: "channel", syncEnabled: true, lastMessage: "Meeting at 3pm", lastMessageTime: "5m ago" },
      { id: "sl-2", name: "#dev-team", type: "channel", syncEnabled: true, lastMessage: "PR merged!", lastMessageTime: "30m ago" },
      { id: "sl-3", name: "#random", type: "channel", syncEnabled: false, lastMessage: "Anyone for coffee?", lastMessageTime: "2h ago" },
    ],
  },
  {
    id: "wechat",
    name: "WeChat",
    icon: "💬",
    status: "disconnected",
    account: "Scan QR code to login",
    channels: [],
  },
  {
    id: "discord",
    name: "Discord",
    icon: "🎮",
    status: "not_configured",
    channels: [],
  },
];

// Available platforms for adding
const availablePlatforms = [
  { id: "wechat", name: "WeChat", icon: "💬" },
  { id: "discord", name: "Discord", icon: "🎮" },
  { id: "whatsapp", name: "WhatsApp", icon: "📲" },
  { id: "messenger", name: "Messenger", icon: "💭" },
];

// Sync frequency options
const syncFrequencyOptions = [
  { id: "realtime", label: "Real-time" },
  { id: "5min", label: "Every 5 minutes" },
  { id: "15min", label: "Every 15 minutes" },
  { id: "30min", label: "Every 30 minutes" },
  { id: "1hour", label: "Every hour" },
];

// Message filter options
const messageFilterOptions = [
  { id: "all", label: "All messages" },
  { id: "mentions", label: "Mentions only" },
  { id: "keywords", label: "Keywords filter" },
  { id: "important", label: "Important messages" },
];

interface IMPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

export function IMPanel({ isOpen, onClose }: IMPanelProps) {
  const [platforms, setPlatforms] = useState<IMPlatform[]>(mockPlatforms);
  const [selectedPlatform, setSelectedPlatform] = useState<IMPlatform | null>(null);
  const [showAddPlatform, setShowAddPlatform] = useState(false);
  const [showSyncSettings, setShowSyncSettings] = useState(false);
  const [syncFrequency, setSyncFrequency] = useState("realtime");
  const [messageFilter, setMessageFilter] = useState("all");
  const [keywordFilter, setKeywordFilter] = useState("");

  // Handle connect/disconnect
  const handleToggleConnection = (platformId: string) => {
    setPlatforms((prev) =>
      prev.map((p) => {
        if (p.id === platformId) {
          if (p.status === "connected") {
            return { ...p, status: "disconnected" as const, lastSync: undefined };
          } else if (p.status === "disconnected") {
            return { ...p, status: "connected" as const, lastSync: "Just now" };
          }
        }
        return p;
      })
    );
    // Update selected platform if it's the one being toggled
    setSelectedPlatform((prev) => {
      if (prev?.id === platformId) {
        const updatedPlatform = platforms.find((p) => p.id === platformId);
        if (updatedPlatform) {
          if (updatedPlatform.status === "connected") {
            return { ...updatedPlatform, status: "disconnected" as const, lastSync: undefined };
          } else if (updatedPlatform.status === "disconnected") {
            return { ...updatedPlatform, status: "connected" as const, lastSync: "Just now" };
          }
        }
      }
      return prev;
    });
  };

  // Handle add platform
  const handleAddPlatform = (platformId: string) => {
    const platformInfo = availablePlatforms.find((p) => p.id === platformId);
    if (platformInfo) {
      const newPlatform: IMPlatform = {
        id: platformId,
        name: platformInfo.name,
        icon: platformInfo.icon,
        status: "disconnected",
        account: "Not configured",
        channels: [],
      };
      setPlatforms((prev) => [...prev, newPlatform]);
      setShowAddPlatform(false);
      setSelectedPlatform(newPlatform);
    }
  };

  // Handle toggle channel sync
  const handleToggleChannelSync = (platformId: string, channelId: string) => {
    setPlatforms((prev) =>
      prev.map((p) => {
        if (p.id === platformId) {
          return {
            ...p,
            channels: p.channels?.map((c) =>
              c.id === channelId ? { ...c, syncEnabled: !c.syncEnabled } : c
            ),
          };
        }
        return p;
      })
    );
    // Update selected platform
    setSelectedPlatform((prev) => {
      if (prev?.id === platformId) {
        return {
          ...prev,
          channels: prev.channels?.map((c) =>
            c.id === channelId ? { ...c, syncEnabled: !c.syncEnabled } : c
          ),
        };
      }
      return prev;
    });
  };

  // Get status badge
  const getStatusBadge = (status: IMPlatform["status"]) => {
    switch (status) {
      case "connected":
        return (
          <span className="flex items-center gap-1 rounded-full bg-success/10 px-2 py-0.5 text-xs font-medium text-success">
            <span className="h-1.5 w-1.5 rounded-full bg-success" />
            Connected
          </span>
        );
      case "disconnected":
        return (
          <span className="flex items-center gap-1 rounded-full bg-warning/10 px-2 py-0.5 text-xs font-medium text-warning">
            <span className="h-1.5 w-1.5 rounded-full bg-warning" />
            Disconnected
          </span>
        );
      case "not_configured":
        return (
          <span className="flex items-center gap-1 rounded-full bg-gray-200 px-2 py-0.5 text-xs font-medium text-text-tertiary">
            <span className="h-1.5 w-1.5 rounded-full bg-text-tertiary" />
            Not configured
          </span>
        );
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="flex h-[85vh] w-[1000px] max-w-[95vw] overflow-hidden rounded-xl bg-bg-primary shadow-2xl">
        {/* Left Navigation - Platform List */}
        <nav className="w-72 shrink-0 border-r border-border bg-bg-secondary">
          <div className="flex h-14 items-center justify-between px-4">
            <h2 className="text-lg font-semibold text-text-primary">IM Platforms</h2>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-text-tertiary transition-colors hover:bg-gray-200 hover:text-text-primary"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Platform List */}
          <div className="p-3">
            <div className="space-y-1">
              {platforms.map((platform) => (
                <button
                  key={platform.id}
                  onClick={() => {
                    setSelectedPlatform(platform);
                    setShowAddPlatform(false);
                    setShowSyncSettings(false);
                  }}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left transition-colors ${
                    selectedPlatform?.id === platform.id && !showAddPlatform && !showSyncSettings
                      ? "bg-gray-200 text-text-primary"
                      : "text-text-secondary hover:bg-gray-100 hover:text-text-primary"
                  }`}
                >
                  <span className="text-2xl">{platform.icon}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between">
                      <span className="font-medium">{platform.name}</span>
                      {getStatusBadge(platform.status)}
                    </div>
                    {platform.account && (
                      <div className="mt-0.5 truncate text-xs text-text-tertiary">
                        {platform.account}
                      </div>
                    )}
                  </div>
                </button>
              ))}
            </div>

            {/* Add Platform Button */}
            <button
              onClick={() => {
                setShowAddPlatform(true);
                setSelectedPlatform(null);
                setShowSyncSettings(false);
              }}
              className={`mt-2 flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm transition-colors ${
                showAddPlatform
                  ? "bg-gray-200 text-text-primary"
                  : "text-text-secondary hover:bg-gray-100 hover:text-text-primary"
              }`}
            >
              <Plus className="h-4 w-4" />
              <span>Add Platform</span>
            </button>
          </div>

          {/* Sync Settings Button */}
          <div className="border-t border-border p-3">
            <button
              onClick={() => {
                setShowSyncSettings(true);
                setSelectedPlatform(null);
                setShowAddPlatform(false);
              }}
              className={`flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm transition-colors ${
                showSyncSettings
                  ? "bg-gray-200 text-text-primary"
                  : "text-text-secondary hover:bg-gray-100 hover:text-text-primary"
              }`}
            >
              <Settings className="h-4 w-4" />
              <span>Sync Settings</span>
            </button>
          </div>
        </nav>

        {/* Right Content */}
        <div className="flex flex-1 flex-col">
          {/* Content Header */}
          <div className="flex h-14 items-center border-b border-border px-6">
            <h3 className="text-base font-medium text-text-primary">
              {showAddPlatform
                ? "Add Platform"
                : showSyncSettings
                  ? "Sync Settings"
                  : selectedPlatform
                    ? selectedPlatform.name
                    : "Select a Platform"}
            </h3>
          </div>

          {/* Content Body */}
          <div className="flex-1 overflow-y-auto p-6">
            {/* Add Platform View */}
            {showAddPlatform && (
              <div className="space-y-6">
                <div className="max-w-2xl">
                  <p className="mb-6 text-sm text-text-secondary">
                    Select a platform to add. Each platform requires different authentication methods.
                  </p>

                  <div className="grid grid-cols-2 gap-3">
                    {availablePlatforms.map((platform) => {
                      const isAdded = platforms.some((p) => p.id === platform.id);
                      return (
                        <button
                          key={platform.id}
                          onClick={() => !isAdded && handleAddPlatform(platform.id)}
                          disabled={isAdded}
                          className={`flex items-center gap-3 rounded-lg border p-4 text-left transition-colors ${
                            isAdded
                              ? "cursor-not-allowed border-border bg-gray-50 opacity-60"
                              : "border-border hover:border-gray-400 hover:bg-gray-50"
                          }`}
                        >
                          <span className="text-2xl">{platform.icon}</span>
                          <div className="flex-1">
                            <div className="font-medium text-text-primary">{platform.name}</div>
                            <div className="text-xs text-text-tertiary">
                              {isAdded ? "Already added" : "Click to add"}
                            </div>
                          </div>
                          {isAdded && (
                            <Check className="h-5 w-5 text-success" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Sync Settings View */}
            {showSyncSettings && (
              <div className="space-y-6">
                <div className="max-w-2xl">
                  <p className="mb-6 text-sm text-text-secondary">
                    Configure global message synchronization settings for all connected platforms.
                  </p>

                  {/* Sync Frequency */}
                  <div className="mb-6 rounded-lg border border-border bg-bg-secondary p-4">
                    <label className="mb-3 flex items-center gap-2 text-sm font-medium text-text-primary">
                      <Clock className="h-4 w-4" />
                      Sync Frequency
                    </label>
                    <div className="space-y-2">
                      {syncFrequencyOptions.map((option) => (
                        <button
                          key={option.id}
                          onClick={() => setSyncFrequency(option.id)}
                          className={`flex w-full items-center justify-between rounded-lg border p-3 text-left text-sm transition-colors ${
                            syncFrequency === option.id
                              ? "border-black bg-gray-50"
                              : "border-border hover:border-gray-300 hover:bg-gray-50"
                          }`}
                        >
                          <span>{option.label}</span>
                          {syncFrequency === option.id && (
                            <div className="flex h-5 w-5 items-center justify-center rounded-full bg-black">
                              <Check className="h-3 w-3 text-white" />
                            </div>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Message Filter */}
                  <div className="mb-6 rounded-lg border border-border bg-bg-secondary p-4">
                    <label className="mb-3 flex items-center gap-2 text-sm font-medium text-text-primary">
                      <Filter className="h-4 w-4" />
                      Message Filter
                    </label>
                    <div className="space-y-2">
                      {messageFilterOptions.map((option) => (
                        <button
                          key={option.id}
                          onClick={() => setMessageFilter(option.id)}
                          className={`flex w-full items-center justify-between rounded-lg border p-3 text-left text-sm transition-colors ${
                            messageFilter === option.id
                              ? "border-black bg-gray-50"
                              : "border-border hover:border-gray-300 hover:bg-gray-50"
                          }`}
                        >
                          <span>{option.label}</span>
                          {messageFilter === option.id && (
                            <div className="flex h-5 w-5 items-center justify-center rounded-full bg-black">
                              <Check className="h-3 w-3 text-white" />
                            </div>
                          )}
                        </button>
                      ))}
                    </div>

                    {/* Keyword Filter Input */}
                    {messageFilter === "keywords" && (
                      <div className="mt-3">
                        <input
                          type="text"
                          value={keywordFilter}
                          onChange={(e) => setKeywordFilter(e.target.value)}
                          placeholder="Enter keywords, separated by commas"
                          className="w-full rounded-lg border border-border bg-bg-tertiary px-3 py-2 text-sm text-text-primary outline-none focus:border-gray-400 focus:ring-1 focus:ring-gray-400"
                        />
                        <p className="mt-1 text-xs text-text-tertiary">
                          Only sync messages containing these keywords
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Notification Settings */}
                  <div className="rounded-lg border border-border bg-bg-secondary p-4">
                    <label className="mb-3 flex items-center gap-2 text-sm font-medium text-text-primary">
                      <Bell className="h-4 w-4" />
                      Notifications
                    </label>
                    <div className="space-y-3">
                      <label className="flex cursor-pointer items-center justify-between">
                        <span className="text-sm text-text-secondary">Enable desktop notifications</span>
                        <input type="checkbox" defaultChecked className="h-4 w-4 rounded border-gray-300" />
                      </label>
                      <label className="flex cursor-pointer items-center justify-between">
                        <span className="text-sm text-text-secondary">Notify for mentions only</span>
                        <input type="checkbox" className="h-4 w-4 rounded border-gray-300" />
                      </label>
                      <label className="flex cursor-pointer items-center justify-between">
                        <span className="text-sm text-text-secondary">Sound notifications</span>
                        <input type="checkbox" defaultChecked className="h-4 w-4 rounded border-gray-300" />
                      </label>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Platform Detail View */}
            {selectedPlatform && !showAddPlatform && !showSyncSettings && (
              <div className="space-y-6">
                <div className="max-w-2xl">
                  {/* Platform Header */}
                  <div className="mb-6 flex items-start justify-between">
                    <div className="flex items-center gap-4">
                      <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-gray-100 text-3xl">
                        {selectedPlatform.icon}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-lg font-semibold text-text-primary">
                            {selectedPlatform.name}
                          </h4>
                          {getStatusBadge(selectedPlatform.status)}
                        </div>
                        {selectedPlatform.account && (
                          <div className="mt-0.5 text-sm text-text-secondary">
                            {selectedPlatform.account}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex gap-2">
                      {selectedPlatform.status === "connected" && (
                        <>
                          <button
                            onClick={() => handleToggleConnection(selectedPlatform.id)}
                            className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm text-text-secondary transition-colors hover:bg-gray-100 hover:text-text-primary"
                          >
                            <Unlink className="h-4 w-4" />
                            Disconnect
                          </button>
                          <button className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm text-text-secondary transition-colors hover:bg-gray-100 hover:text-text-primary">
                            <RefreshCw className="h-4 w-4" />
                            Sync Now
                          </button>
                        </>
                      )}
                      {selectedPlatform.status === "disconnected" && (
                        <button
                          onClick={() => handleToggleConnection(selectedPlatform.id)}
                          className="flex items-center gap-1.5 rounded-lg bg-black px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-gray-800"
                        >
                          <Link className="h-4 w-4" />
                          Connect
                        </button>
                      )}
                      {selectedPlatform.status === "not_configured" && (
                        <button className="flex items-center gap-1.5 rounded-lg bg-black px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-gray-800">
                          <Plus className="h-4 w-4" />
                          Configure
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Connection Info */}
                  {selectedPlatform.status === "connected" && (
                    <>
                      {/* Last Sync */}
                      <div className="mb-6 rounded-lg border border-border bg-bg-secondary p-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Clock className="h-4 w-4 text-text-tertiary" />
                            <span className="text-sm text-text-secondary">Last synced</span>
                          </div>
                          <span className="text-sm font-medium text-text-primary">
                            {selectedPlatform.lastSync || "Never"}
                          </span>
                        </div>
                      </div>

                      {/* Synced Channels */}
                      <div className="mb-6">
                        <h5 className="mb-3 text-sm font-medium text-text-primary">
                          Synced Channels
                        </h5>
                        <div className="space-y-2">
                          {selectedPlatform.channels && selectedPlatform.channels.length > 0 ? (
                            selectedPlatform.channels.map((channel) => (
                              <div
                                key={channel.id}
                                className="flex items-center justify-between rounded-lg border border-border bg-bg-secondary p-3"
                              >
                                <div className="flex items-center gap-3">
                                  {channel.type === "channel" ? (
                                    <Hash className="h-4 w-4 text-text-tertiary" />
                                  ) : channel.type === "group" ? (
                                    <MessageCircle className="h-4 w-4 text-text-tertiary" />
                                  ) : (
                                    <AtSign className="h-4 w-4 text-text-tertiary" />
                                  )}
                                  <div>
                                    <div className="text-sm font-medium text-text-primary">
                                      {channel.name}
                                    </div>
                                    {channel.lastMessage && (
                                      <div className="text-xs text-text-tertiary">
                                        {channel.lastMessage} • {channel.lastMessageTime}
                                      </div>
                                    )}
                                  </div>
                                </div>
                                <div className="flex items-center gap-2">
                                  <button
                                    onClick={() => handleToggleChannelSync(selectedPlatform.id, channel.id)}
                                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                                      channel.syncEnabled
                                        ? "bg-success/10 text-success"
                                        : "bg-gray-100 text-text-tertiary"
                                    }`}
                                  >
                                    {channel.syncEnabled ? "Syncing" : "Paused"}
                                  </button>
                                </div>
                              </div>
                            ))
                          ) : (
                            <div className="rounded-lg border border-dashed border-gray-300 p-6 text-center">
                              <p className="text-sm text-text-tertiary">No channels configured</p>
                            </div>
                          )}
                        </div>

                        {/* Add Channel Button */}
                        <button className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-gray-300 py-2.5 text-sm text-text-secondary transition-colors hover:border-gray-400 hover:text-text-primary">
                          <Plus className="h-4 w-4" />
                          Add Channel
                        </button>
                      </div>
                    </>
                  )}

                  {/* QR Code Login for WeChat */}
                  {selectedPlatform.status === "disconnected" && selectedPlatform.id === "wechat" && (
                    <div className="rounded-lg border border-border bg-bg-secondary p-6 text-center">
                      <QrCode className="mx-auto mb-4 h-24 w-24 text-text-tertiary" />
                      <h5 className="mb-2 text-sm font-medium text-text-primary">
                        Scan QR Code to Login
                      </h5>
                      <p className="mb-4 text-xs text-text-tertiary">
                        Open WeChat on your phone and scan the QR code to connect
                      </p>
                      <button
                        onClick={() => handleToggleConnection(selectedPlatform.id)}
                        className="rounded-lg bg-black px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-gray-800"
                      >
                        Generate QR Code
                      </button>
                    </div>
                  )}

                  {/* Configuration for not_configured */}
                  {selectedPlatform.status === "not_configured" && (
                    <div className="rounded-lg border border-border bg-bg-secondary p-6">
                      <h5 className="mb-4 text-sm font-medium text-text-primary">
                        Configure {selectedPlatform.name}
                      </h5>

                      {/* OAuth Option */}
                      <div className="mb-3">
                        <button className="flex w-full items-center justify-between rounded-lg border border-border p-4 text-left transition-colors hover:bg-gray-50">
                          <div>
                            <div className="font-medium text-text-primary">OAuth</div>
                            <div className="text-xs text-text-tertiary">
                              Sign in with your {selectedPlatform.name} account
                            </div>
                          </div>
                          <ChevronRight className="h-4 w-4 text-text-tertiary" />
                        </button>
                      </div>

                      {/* Token Option */}
                      <div className="mb-3">
                        <button className="flex w-full items-center justify-between rounded-lg border border-border p-4 text-left transition-colors hover:bg-gray-50">
                          <div>
                            <div className="font-medium text-text-primary">Bot Token</div>
                            <div className="text-xs text-text-tertiary">
                              Connect using a bot access token
                            </div>
                          </div>
                          <ChevronRight className="h-4 w-4 text-text-tertiary" />
                        </button>
                      </div>

                      {/* Webhook Option */}
                      <div>
                        <button className="flex w-full items-center justify-between rounded-lg border border-border p-4 text-left transition-colors hover:bg-gray-50">
                          <div>
                            <div className="font-medium text-text-primary">Webhook</div>
                            <div className="text-xs text-text-tertiary">
                              Set up a webhook for message delivery
                            </div>
                          </div>
                          <ChevronRight className="h-4 w-4 text-text-tertiary" />
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Danger Zone */}
                  <div className="mt-6 rounded-lg border border-red-200 bg-red-50 p-4">
                    <h5 className="mb-2 text-sm font-medium text-red-800">Danger Zone</h5>
                    <p className="mb-3 text-xs text-red-600">
                      Remove this platform and delete all associated data
                    </p>
                    <button className="flex items-center gap-1.5 rounded-lg border border-red-300 px-3 py-1.5 text-sm text-red-600 transition-colors hover:bg-red-100">
                      <Trash2 className="h-4 w-4" />
                      Remove Platform
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Empty State */}
            {!selectedPlatform && !showAddPlatform && !showSyncSettings && (
              <div className="flex h-full flex-col items-center justify-center text-center">
                <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gray-100">
                  <MessageCircle className="h-8 w-8 text-text-tertiary" />
                </div>
                <h4 className="mb-2 text-lg font-medium text-text-primary">
                  Select a Platform
                </h4>
                <p className="max-w-sm text-sm text-text-secondary">
                  Choose a platform from the list to view details, configure connections, or manage synced channels.
                </p>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex h-16 items-center justify-end gap-3 border-t border-border px-6">
            <button
              onClick={onClose}
              className="rounded-lg bg-black px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-gray-800"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
