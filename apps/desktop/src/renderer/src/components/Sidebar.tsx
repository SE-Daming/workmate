import { useState, useEffect, useCallback } from "react";
import {
  MessageSquare,
  Settings,
  Plus,
  Search,
  Zap,
  Plug,
  Puzzle,
  Webhook,
  ListTodo,
  MessageCircle,
  ChevronDown,
  ChevronRight,
  Folder,
} from "lucide-react";
import { useSettings, type Conversation } from "../contexts/SettingsContext";

// Format relative time
function formatRelativeTime(timestamp: number): string {
  const now = Date.now();
  const diff = now - timestamp;
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7) return `${days}d ago`;
  return new Date(timestamp).toLocaleDateString();
}

// Sidebar navigation items
const navItems = [
  { id: "skills", icon: Zap, label: "Skills", count: 12 },
  { id: "mcp", icon: Plug, label: "MCP", count: 5 },
  { id: "plugins", icon: Puzzle, label: "Plugins", count: 3 },
  { id: "hooks", icon: Webhook, label: "Hooks", count: 8 },
  { id: "tasks", icon: ListTodo, label: "Tasks", count: 2 },
  { id: "im", icon: MessageCircle, label: "IM", count: 0 },
];

interface SidebarProps {
  onNavigate?: (id: string) => void;
  onOpenSettings?: () => void;
  onNewChat?: () => void;
  onSelectConversation?: (id: string) => void;
}

export function Sidebar({ onNavigate, onOpenSettings, onNewChat, onSelectConversation }: SidebarProps) {
  const { currentConversationId, setCurrentConversationId, isNewChat, setIsNewChat } = useSettings();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeItem, setActiveItem] = useState<string | null>(null);
  const [expandedSections, setExpandedSections] = useState<Set<string>>(
    new Set(["chats", "tools"])
  );

  // Load conversations from Memory API
  useEffect(() => {
    const loadConversations = async () => {
      try {
        // Ensure memory store is initialized
        await window.electronAPI.memory.initialize();
        const list = await window.electronAPI.memory.listConversations(50, 0);
        setConversations(list || []);
      } catch (e) {
        console.error("Failed to load conversations:", e);
      }
    };

    loadConversations();
  }, []);

  // Refresh conversations when current conversation changes
  const refreshConversations = useCallback(async () => {
    try {
      const list = await window.electronAPI.memory.listConversations(50, 0);
      setConversations(list || []);
    } catch (e) {
      console.error("Failed to refresh conversations:", e);
    }
  }, []);

  // Refresh on focus or when currentConversationId changes
  useEffect(() => {
    refreshConversations();
  }, [currentConversationId, refreshConversations]);

  const toggleSection = (section: string) => {
    setExpandedSections((prev) => {
      const next = new Set(prev);
      if (next.has(section)) {
        next.delete(section);
      } else {
        next.add(section);
      }
      return next;
    });
  };

  const handleNavClick = (id: string) => {
    setActiveItem(id);
    onNavigate?.(id);
  };

  const handleNewChat = async () => {
    setIsNewChat(true);
    setCurrentConversationId(null);
    onNewChat?.();
  };

  const handleSelectConversation = async (id: string) => {
    setIsNewChat(false);
    setCurrentConversationId(id);
    onSelectConversation?.(id);
  };

  return (
    <aside className="flex w-60 flex-col border-r border-border bg-bg-secondary">
      {/* Header with Logo */}
      <div className="flex h-14 items-center px-4">
        <div className="flex items-center gap-2">
          <img
            src="../../../resources/icon.png"
            alt="Workmate"
            className="h-8 w-8 rounded-lg object-contain"
            onError={(e) => {
              // Fallback to text if image fails to load
              e.currentTarget.style.display = "none";
            }}
          />
          <span className="text-lg font-semibold text-text-primary">Workmate</span>
        </div>
      </div>

      {/* New Chat Button */}
      <div className="px-3 py-2">
        <button
          onClick={handleNewChat}
          className="flex w-full items-center gap-2 rounded-lg bg-black px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-gray-800"
        >
          <Plus className="h-4 w-4" />
          <span>New chat</span>
        </button>
      </div>

      {/* Search */}
      <div className="px-3 pb-2">
        <div className="flex items-center gap-2 rounded-lg bg-gray-100 px-3 py-2">
          <Search className="h-4 w-4 text-text-tertiary" />
          <input
            type="text"
            placeholder="Search..."
            className="w-full bg-transparent text-sm outline-none placeholder:text-text-tertiary"
          />
        </div>
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto">
        {/* Chats Section */}
        <div className="px-3">
          <button
            onClick={() => toggleSection("chats")}
            className="flex w-full items-center justify-between px-3 py-2 text-xs font-medium uppercase tracking-wide text-text-tertiary hover:text-text-secondary"
          >
            <span>Chats</span>
            {expandedSections.has("chats") ? (
              <ChevronDown className="h-3 w-3" />
            ) : (
              <ChevronRight className="h-3 w-3" />
            )}
          </button>
          {expandedSections.has("chats") && (
            <div className="space-y-1 pb-2">
              {conversations.map((conv) => (
                <button
                  key={conv.id}
                  onClick={() => handleSelectConversation(conv.id)}
                  className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                    currentConversationId === conv.id
                      ? "bg-gray-200 text-text-primary"
                      : "hover:bg-gray-100 text-text-secondary hover:text-text-primary"
                  }`}
                >
                  <MessageSquare className="h-4 w-4 shrink-0 text-text-tertiary" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-text-primary">{conv.title}</div>
                    <div className="text-xs text-text-tertiary">{formatRelativeTime(conv.updatedAt)}</div>
                  </div>
                </button>
              ))}
              {conversations.length === 0 && (
                <div className="px-3 py-2 text-sm text-text-tertiary">
                  No conversations yet
                </div>
              )}
            </div>
          )}
        </div>

        {/* Tools Section */}
        <div className="px-3 pt-2">
          <button
            onClick={() => toggleSection("tools")}
            className="flex w-full items-center justify-between px-3 py-2 text-xs font-medium uppercase tracking-wide text-text-tertiary hover:text-text-secondary"
          >
            <span>Tools</span>
            {expandedSections.has("tools") ? (
              <ChevronDown className="h-3 w-3" />
            ) : (
              <ChevronRight className="h-3 w-3" />
            )}
          </button>
          {expandedSections.has("tools") && (
            <div className="space-y-1 pb-2">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => handleNavClick(item.id)}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                    activeItem === item.id
                      ? "bg-gray-200 text-text-primary"
                      : "text-text-secondary hover:bg-gray-100 hover:text-text-primary"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <item.icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </div>
                  {item.count > 0 && (
                    <span className="rounded-full bg-gray-200 px-2 py-0.5 text-xs text-text-tertiary">
                      {item.count}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Projects Section (Placeholder) */}
        <div className="px-3 pt-2">
          <button
            onClick={() => toggleSection("projects")}
            className="flex w-full items-center justify-between px-3 py-2 text-xs font-medium uppercase tracking-wide text-text-tertiary hover:text-text-secondary"
          >
            <span>Projects</span>
            {expandedSections.has("projects") ? (
              <ChevronDown className="h-3 w-3" />
            ) : (
              <ChevronRight className="h-3 w-3" />
            )}
          </button>
          {expandedSections.has("projects") && (
            <div className="space-y-1 pb-2">
              <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-text-secondary transition-colors hover:bg-gray-100 hover:text-text-primary">
                <Folder className="h-4 w-4 shrink-0" />
                <span className="truncate">workmate</span>
              </button>
              <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-text-secondary transition-colors hover:bg-gray-100 hover:text-text-primary">
                <Folder className="h-4 w-4 shrink-0" />
                <span className="truncate">claude-code</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Footer - Settings */}
      <div className="border-t border-border p-3">
        <button
          onClick={onOpenSettings}
          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-text-secondary transition-colors hover:bg-gray-200 hover:text-text-primary"
        >
          <Settings className="h-4 w-4" />
          <span>Settings</span>
        </button>
      </div>
    </aside>
  );
}
