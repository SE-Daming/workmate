import { useState } from "react";
import {
  X,
  Server,
  Play,
  Square,
  AlertCircle,
  ChevronDown,
  ChevronRight,
  Plus,
  Trash2,
  Settings2,
  Wrench,
  ToggleLeft,
  ToggleRight,
  Loader2,
} from "lucide-react";

// MCP Server status type
type MCPServerStatus = "running" | "stopped" | "error";

// Transport type
type TransportType = "stdio" | "http";

// MCP Tool type
interface MCPTool {
  name: string;
  description: string;
}

// MCP Server type
interface MCPServer {
  id: string;
  name: string;
  description: string;
  status: MCPServerStatus;
  enabled: boolean;
  transport: TransportType;
  command: string;
  args: string[];
  env: Record<string, string>;
  url?: string; // For HTTP transport
  tools: MCPTool[];
}

// Mock data for UI prototype
const mockServers: MCPServer[] = [
  {
    id: "filesystem",
    name: "filesystem",
    description: "File system operations",
    status: "running",
    enabled: true,
    transport: "stdio",
    command: "npx",
    args: ["-y", "@anthropic-ai/mcp-server-filesystem", "/tmp"],
    env: {},
    tools: [
      { name: "read_file", description: "Read contents of a file" },
      { name: "write_file", description: "Write content to a file" },
      { name: "list_directory", description: "List contents of a directory" },
      { name: "create_directory", description: "Create a new directory" },
      { name: "delete_file", description: "Delete a file" },
      { name: "move_file", description: "Move or rename a file" },
      { name: "copy_file", description: "Copy a file" },
      { name: "search_files", description: "Search for files matching a pattern" },
    ],
  },
  {
    id: "github",
    name: "github",
    description: "GitHub API integration",
    status: "running",
    enabled: true,
    transport: "stdio",
    command: "npx",
    args: ["-y", "@anthropic-ai/mcp-server-github"],
    env: { GITHUB_TOKEN: "ghp_xxxx" },
    tools: [
      { name: "create_issue", description: "Create a new GitHub issue" },
      { name: "list_issues", description: "List repository issues" },
      { name: "create_pull_request", description: "Create a pull request" },
      { name: "list_pull_requests", description: "List pull requests" },
      { name: "get_file_contents", description: "Get file contents from repo" },
      { name: "push_files", description: "Push files to repository" },
      { name: "search_repositories", description: "Search GitHub repositories" },
      { name: "get_repository", description: "Get repository details" },
      { name: "list_commits", description: "List commits in a repository" },
      { name: "get_issue", description: "Get issue details" },
      { name: "add_issue_comment", description: "Add comment to issue" },
      { name: "update_issue", description: "Update an existing issue" },
    ],
  },
  {
    id: "puppeteer",
    name: "puppeteer",
    description: "Browser automation",
    status: "stopped",
    enabled: false,
    transport: "stdio",
    command: "npx",
    args: ["-y", "@anthropic-ai/mcp-server-puppeteer"],
    env: {},
    tools: [
      { name: "navigate", description: "Navigate to a URL" },
      { name: "screenshot", description: "Take a screenshot" },
      { name: "click", description: "Click an element" },
      { name: "type", description: "Type text into an element" },
      { name: "evaluate", description: "Execute JavaScript in browser" },
    ],
  },
  {
    id: "postgres",
    name: "postgres",
    description: "Database queries",
    status: "error",
    enabled: true,
    transport: "stdio",
    command: "npx",
    args: ["-y", "@anthropic-ai/mcp-server-postgres"],
    env: { DATABASE_URL: "postgresql://localhost:5432/mydb" },
    tools: [
      { name: "query", description: "Execute SQL queries" },
      { name: "list_tables", description: "List all tables in database" },
      { name: "describe_table", description: "Show table schema" },
    ],
  },
];

interface MCPPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

export function MCPPanel({ isOpen, onClose }: MCPPanelProps) {
  const [servers, setServers] = useState<MCPServer[]>(mockServers);
  const [expandedServers, setExpandedServers] = useState<Set<string>>(new Set());
  const [showAddServer, setShowAddServer] = useState(false);
  const [editingServer, setEditingServer] = useState<MCPServer | null>(null);
  const [newServer, setNewServer] = useState<Partial<MCPServer>>({
    name: "",
    description: "",
    transport: "stdio",
    command: "",
    args: [],
    env: {},
    url: "",
  });
  const [newArg, setNewArg] = useState("");
  const [newEnvKey, setNewEnvKey] = useState("");
  const [newEnvValue, setNewEnvValue] = useState("");

  // Toggle server enabled state
  const toggleServerEnabled = (id: string) => {
    setServers((prev) =>
      prev.map((s) => {
        if (s.id === id) {
          const newEnabled = !s.enabled;
          return {
            ...s,
            enabled: newEnabled,
            status: newEnabled ? "running" : "stopped",
          };
        }
        return s;
      })
    );
  };

  // Toggle server expanded state
  const toggleServerExpanded = (id: string) => {
    setExpandedServers((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  // Start server
  const startServer = (id: string) => {
    setServers((prev) =>
      prev.map((s) => (s.id === id ? { ...s, status: "running" } : s))
    );
  };

  // Stop server
  const stopServer = (id: string) => {
    setServers((prev) =>
      prev.map((s) => (s.id === id ? { ...s, status: "stopped" } : s))
    );
  };

  // Delete server
  const deleteServer = (id: string) => {
    setServers((prev) => prev.filter((s) => s.id !== id));
  };

  // Add argument to new server
  const addArg = () => {
    if (newArg.trim()) {
      setNewServer((prev) => ({
        ...prev,
        args: [...(prev.args || []), newArg.trim()],
      }));
      setNewArg("");
    }
  };

  // Remove argument from new server
  const removeArg = (index: number) => {
    setNewServer((prev) => ({
      ...prev,
      args: (prev.args || []).filter((_, i) => i !== index),
    }));
  };

  // Add environment variable to new server
  const addEnv = () => {
    if (newEnvKey.trim() && newEnvValue.trim()) {
      setNewServer((prev) => ({
        ...prev,
        env: { ...prev.env, [newEnvKey.trim()]: newEnvValue.trim() },
      }));
      setNewEnvKey("");
      setNewEnvValue("");
    }
  };

  // Remove environment variable from new server
  const removeEnv = (key: string) => {
    setNewServer((prev) => {
      const { [key]: _, ...rest } = prev.env || {};
      return { ...prev, env: rest };
    });
  };

  // Add new server
  const handleAddServer = () => {
    if (!newServer.name?.trim()) return;

    const server: MCPServer = {
      id: `custom-${Date.now()}`,
      name: newServer.name.trim(),
      description: newServer.description || "",
      status: "stopped",
      enabled: false,
      transport: newServer.transport || "stdio",
      command: newServer.command || "",
      args: newServer.args || [],
      env: newServer.env || {},
      url: newServer.url,
      tools: [],
    };

    setServers((prev) => [...prev, server]);
    setShowAddServer(false);
    setNewServer({
      name: "",
      description: "",
      transport: "stdio",
      command: "",
      args: [],
      env: {},
      url: "",
    });
  };

  // Get status icon
  const getStatusIcon = (status: MCPServerStatus) => {
    switch (status) {
      case "running":
        return <Play className="h-3.5 w-3.5 text-success" />;
      case "stopped":
        return <Square className="h-3.5 w-3.5 text-text-tertiary" />;
      case "error":
        return <AlertCircle className="h-3.5 w-3.5 text-error" />;
    }
  };

  // Get status color class
  const getStatusColor = (status: MCPServerStatus) => {
    switch (status) {
      case "running":
        return "text-success";
      case "stopped":
        return "text-text-tertiary";
      case "error":
        return "text-error";
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="flex h-[80vh] w-[900px] max-w-[95vw] overflow-hidden rounded-xl bg-bg-primary shadow-2xl">
        {/* Left Navigation */}
        <nav className="w-52 shrink-0 border-r border-border bg-bg-secondary">
          <div className="flex h-14 items-center justify-between px-4">
            <h2 className="text-lg font-semibold text-text-primary">MCP</h2>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-text-tertiary transition-colors hover:bg-gray-200 hover:text-text-primary"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="p-2">
            <button
              onClick={() => setShowAddServer(true)}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-text-secondary transition-colors hover:bg-gray-100 hover:text-text-primary"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span>Add Server</span>
            </button>
          </div>
          <div className="px-4 py-2">
            <p className="text-xs font-medium uppercase tracking-wide text-text-tertiary">
              Servers ({servers.length})
            </p>
          </div>
          <div className="space-y-1 px-2">
            {servers.map((server) => (
              <div
                key={server.id}
                className={`flex items-center gap-2 rounded-lg px-3 py-2 ${
                  !server.enabled ? "opacity-60" : ""
                }`}
              >
                {getStatusIcon(server.status)}
                <span className="flex-1 truncate text-sm text-text-primary">
                  {server.name}
                </span>
                <span className="text-xs text-text-tertiary">
                  {server.tools.length}
                </span>
              </div>
            ))}
          </div>
        </nav>

        {/* Right Content */}
        <div className="flex flex-1 flex-col">
          {/* Content Header */}
          <div className="flex h-14 items-center justify-between border-b border-border px-6">
            <h3 className="text-base font-medium text-text-primary">
              MCP Servers
            </h3>
            <div className="flex items-center gap-2 text-sm text-text-secondary">
              <Server className="h-4 w-4" />
              <span>{servers.filter((s) => s.status === "running").length} running</span>
            </div>
          </div>

          {/* Content Body */}
          <div className="flex-1 overflow-y-auto p-6">
            {showAddServer ? (
              /* Add Server Form */
              <div className="mx-auto max-w-2xl space-y-6">
                <div className="rounded-lg border border-border bg-bg-secondary p-6">
                  <h4 className="mb-4 text-sm font-medium text-text-primary">
                    Add New MCP Server
                  </h4>

                  <div className="space-y-4">
                    {/* Name */}
                    <div>
                      <label className="mb-1.5 block text-sm text-text-secondary">
                        Name
                      </label>
                      <input
                        type="text"
                        value={newServer.name || ""}
                        onChange={(e) =>
                          setNewServer((prev) => ({ ...prev, name: e.target.value }))
                        }
                        placeholder="my-server"
                        className="w-full rounded-lg border border-border bg-bg-tertiary px-3 py-2 text-sm text-text-primary outline-none focus:border-gray-400 focus:ring-1 focus:ring-gray-400"
                      />
                    </div>

                    {/* Description */}
                    <div>
                      <label className="mb-1.5 block text-sm text-text-secondary">
                        Description
                      </label>
                      <input
                        type="text"
                        value={newServer.description || ""}
                        onChange={(e) =>
                          setNewServer((prev) => ({ ...prev, description: e.target.value }))
                        }
                        placeholder="Server description"
                        className="w-full rounded-lg border border-border bg-bg-tertiary px-3 py-2 text-sm text-text-primary outline-none focus:border-gray-400 focus:ring-1 focus:ring-gray-400"
                      />
                    </div>

                    {/* Transport Type */}
                    <div>
                      <label className="mb-1.5 block text-sm text-text-secondary">
                        Transport
                      </label>
                      <div className="flex gap-2">
                        <button
                          onClick={() =>
                            setNewServer((prev) => ({ ...prev, transport: "stdio" }))
                          }
                          className={`flex-1 rounded-lg border px-3 py-2 text-sm transition-colors ${
                            newServer.transport === "stdio"
                              ? "border-black bg-gray-50 text-text-primary"
                              : "border-border text-text-secondary hover:border-gray-300"
                          }`}
                        >
                          stdio
                        </button>
                        <button
                          onClick={() =>
                            setNewServer((prev) => ({ ...prev, transport: "http" }))
                          }
                          className={`flex-1 rounded-lg border px-3 py-2 text-sm transition-colors ${
                            newServer.transport === "http"
                              ? "border-black bg-gray-50 text-text-primary"
                              : "border-border text-text-secondary hover:border-gray-300"
                          }`}
                        >
                          HTTP
                        </button>
                      </div>
                    </div>

                    {/* Command (stdio) */}
                    {newServer.transport === "stdio" && (
                      <>
                        <div>
                          <label className="mb-1.5 block text-sm text-text-secondary">
                            Command
                          </label>
                          <input
                            type="text"
                            value={newServer.command || ""}
                            onChange={(e) =>
                              setNewServer((prev) => ({ ...prev, command: e.target.value }))
                            }
                            placeholder="npx"
                            className="w-full rounded-lg border border-border bg-bg-tertiary px-3 py-2 text-sm text-text-primary outline-none focus:border-gray-400 focus:ring-1 focus:ring-gray-400"
                          />
                        </div>

                        {/* Args */}
                        <div>
                          <label className="mb-1.5 block text-sm text-text-secondary">
                            Arguments
                          </label>
                          <div className="space-y-2">
                            {(newServer.args || []).map((arg, index) => (
                              <div key={index} className="flex items-center gap-2">
                                <input
                                  type="text"
                                  value={arg}
                                  readOnly
                                  className="flex-1 rounded-lg border border-border bg-bg-tertiary px-3 py-2 text-sm text-text-primary"
                                />
                                <button
                                  onClick={() => removeArg(index)}
                                  className="rounded p-1.5 text-text-tertiary hover:bg-gray-200 hover:text-red-500"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            ))}
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                value={newArg}
                                onChange={(e) => setNewArg(e.target.value)}
                                placeholder="-y @anthropic-ai/mcp-server-xxx"
                                className="flex-1 rounded-lg border border-border bg-bg-tertiary px-3 py-2 text-sm text-text-primary outline-none focus:border-gray-400 focus:ring-1 focus:ring-gray-400"
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    e.preventDefault();
                                    addArg();
                                  }
                                }}
                              />
                              <button
                                onClick={addArg}
                                disabled={!newArg.trim()}
                                className="rounded-lg bg-gray-100 px-3 py-2 text-sm text-text-primary transition-colors hover:bg-gray-200 disabled:opacity-50"
                              >
                                Add
                              </button>
                            </div>
                          </div>
                        </div>
                      </>
                    )}

                    {/* URL (HTTP) */}
                    {newServer.transport === "http" && (
                      <div>
                        <label className="mb-1.5 block text-sm text-text-secondary">
                          URL
                        </label>
                        <input
                          type="text"
                          value={newServer.url || ""}
                          onChange={(e) =>
                            setNewServer((prev) => ({ ...prev, url: e.target.value }))
                          }
                          placeholder="http://localhost:3000/mcp"
                          className="w-full rounded-lg border border-border bg-bg-tertiary px-3 py-2 text-sm text-text-primary outline-none focus:border-gray-400 focus:ring-1 focus:ring-gray-400"
                        />
                      </div>
                    )}

                    {/* Environment Variables */}
                    <div>
                      <label className="mb-1.5 block text-sm text-text-secondary">
                        Environment Variables
                      </label>
                      <div className="space-y-2">
                        {Object.entries(newServer.env || {}).map(([key, value]) => (
                          <div key={key} className="flex items-center gap-2">
                            <input
                              type="text"
                              value={`${key}=${value}`}
                              readOnly
                              className="flex-1 rounded-lg border border-border bg-bg-tertiary px-3 py-2 font-mono text-sm text-text-primary"
                            />
                            <button
                              onClick={() => removeEnv(key)}
                              className="rounded p-1.5 text-text-tertiary hover:bg-gray-200 hover:text-red-500"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        ))}
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={newEnvKey}
                            onChange={(e) => setNewEnvKey(e.target.value)}
                            placeholder="API_KEY"
                            className="flex-1 rounded-lg border border-border bg-bg-tertiary px-3 py-2 text-sm text-text-primary outline-none focus:border-gray-400 focus:ring-1 focus:ring-gray-400"
                          />
                          <input
                            type="text"
                            value={newEnvValue}
                            onChange={(e) => setNewEnvValue(e.target.value)}
                            placeholder="value"
                            className="flex-1 rounded-lg border border-border bg-bg-tertiary px-3 py-2 text-sm text-text-primary outline-none focus:border-gray-400 focus:ring-1 focus:ring-gray-400"
                          />
                          <button
                            onClick={addEnv}
                            disabled={!newEnvKey.trim() || !newEnvValue.trim()}
                            className="rounded-lg bg-gray-100 px-3 py-2 text-sm text-text-primary transition-colors hover:bg-gray-200 disabled:opacity-50"
                          >
                            Add
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Form Actions */}
                <div className="flex justify-end gap-3">
                  <button
                    onClick={() => setShowAddServer(false)}
                    className="rounded-lg px-4 py-2 text-sm font-medium text-text-secondary transition-colors hover:bg-gray-100 hover:text-text-primary"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleAddServer}
                    disabled={!newServer.name?.trim()}
                    className="flex items-center gap-2 rounded-lg bg-black px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-gray-800 disabled:opacity-50"
                  >
                    <Plus className="h-4 w-4" />
                    Add Server
                  </button>
                </div>
              </div>
            ) : (
              /* Server List */
              <div className="space-y-3">
                {servers.map((server) => (
                  <div
                    key={server.id}
                    className={`rounded-lg border border-border bg-bg-secondary transition-colors ${
                      !server.enabled ? "opacity-70" : ""
                    }`}
                  >
                    {/* Server Header */}
                    <div className="flex items-center gap-3 p-4">
                      {/* Enable/Disable Toggle */}
                      <button
                        onClick={() => toggleServerEnabled(server.id)}
                        className="shrink-0"
                      >
                        {server.enabled ? (
                          <ToggleRight className="h-6 w-6 text-success" />
                        ) : (
                          <ToggleLeft className="h-6 w-6 text-text-tertiary" />
                        )}
                      </button>

                      {/* Status Indicator */}
                      <div className="flex items-center gap-2">
                        {getStatusIcon(server.status)}
                      </div>

                      {/* Server Info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-text-primary">
                            {server.name}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-xs ${getStatusColor(
                              server.status
                            )} bg-opacity-10`}
                          >
                            {server.status}
                          </span>
                        </div>
                        <p className="text-sm text-text-secondary truncate">
                          {server.description}
                        </p>
                      </div>

                      {/* Tool Count */}
                      <div className="flex items-center gap-1 text-sm text-text-tertiary">
                        <Wrench className="h-4 w-4" />
                        <span>{server.tools.length} tools</span>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center gap-1">
                        {server.status === "running" && (
                          <button
                            onClick={() => stopServer(server.id)}
                            className="rounded-lg p-2 text-text-tertiary transition-colors hover:bg-gray-200 hover:text-text-primary"
                            title="Stop server"
                          >
                            <Square className="h-4 w-4" />
                          </button>
                        )}
                        {(server.status === "stopped" || server.status === "error") && (
                          <button
                            onClick={() => startServer(server.id)}
                            className="rounded-lg p-2 text-text-tertiary transition-colors hover:bg-gray-200 hover:text-text-primary"
                            title="Start server"
                          >
                            <Play className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          onClick={() => setEditingServer(server)}
                          className="rounded-lg p-2 text-text-tertiary transition-colors hover:bg-gray-200 hover:text-text-primary"
                          title="Edit server"
                        >
                          <Settings2 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => deleteServer(server.id)}
                          className="rounded-lg p-2 text-text-tertiary transition-colors hover:bg-gray-200 hover:text-red-500"
                          title="Delete server"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      {/* Expand Toggle */}
                      <button
                        onClick={() => toggleServerExpanded(server.id)}
                        className="rounded-lg p-2 text-text-tertiary transition-colors hover:bg-gray-200 hover:text-text-primary"
                      >
                        {expandedServers.has(server.id) ? (
                          <ChevronDown className="h-4 w-4" />
                        ) : (
                          <ChevronRight className="h-4 w-4" />
                        )}
                      </button>
                    </div>

                    {/* Expanded Tools List */}
                    {expandedServers.has(server.id) && (
                      <div className="border-t border-border px-4 py-3">
                        <div className="mb-2 text-xs font-medium uppercase tracking-wide text-text-tertiary">
                          Tools
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          {server.tools.map((tool) => (
                            <div
                              key={tool.name}
                              className="rounded-lg bg-bg-tertiary p-3"
                            >
                              <div className="flex items-center gap-2">
                                <Wrench className="h-3.5 w-3.5 text-text-tertiary" />
                                <span className="text-sm font-medium text-text-primary">
                                  {tool.name}
                                </span>
                              </div>
                              <p className="mt-1 text-xs text-text-tertiary">
                                {tool.description}
                              </p>
                            </div>
                          ))}
                        </div>

                        {/* Server Config Preview */}
                        <div className="mt-4">
                          <div className="mb-2 text-xs font-medium uppercase tracking-wide text-text-tertiary">
                            Configuration
                          </div>
                          <div className="rounded-lg bg-bg-tertiary p-3 font-mono text-xs text-text-secondary">
                            <div>
                              <span className="text-text-tertiary">transport:</span>{" "}
                              {server.transport}
                            </div>
                            {server.transport === "stdio" && (
                              <>
                                <div>
                                  <span className="text-text-tertiary">command:</span>{" "}
                                  {server.command}
                                </div>
                                <div>
                                  <span className="text-text-tertiary">args:</span>{" "}
                                  {server.args.join(" ")}
                                </div>
                              </>
                            )}
                            {server.transport === "http" && server.url && (
                              <div>
                                <span className="text-text-tertiary">url:</span>{" "}
                                {server.url}
                              </div>
                            )}
                            {Object.keys(server.env).length > 0 && (
                              <div>
                                <span className="text-text-tertiary">env:</span>{" "}
                                {Object.entries(server.env)
                                  .map(([k, v]) => `${k}=***`)
                                  .join(", ")}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex h-16 items-center justify-end gap-3 border-t border-border px-6">
            <button
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-sm font-medium text-text-secondary transition-colors hover:bg-gray-100 hover:text-text-primary"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
