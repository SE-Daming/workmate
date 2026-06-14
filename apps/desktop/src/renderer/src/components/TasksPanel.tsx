import { useState } from "react";
import {
  X,
  ListTodo,
  Play,
  Clock,
  CheckCircle,
  XCircle,
  AlertCircle,
  RefreshCw,
  Trash2,
  Plus,
  ChevronRight,
  Calendar,
  Repeat,
  Edit2,
} from "lucide-react";

// Task status type
type TaskStatus = "pending" | "running" | "completed" | "failed";

// Task type
interface Task {
  id: string;
  name: string;
  description: string;
  status: TaskStatus;
  progress: number;
  createdAt: string;
  logs?: string[];
  error?: string;
}

// Cron task type
interface CronTask {
  id: string;
  name: string;
  schedule: string;
  scheduleDisplay: string;
  enabled: boolean;
  lastRun?: string;
  nextRun?: string;
}

// Filter options
const filterOptions = [
  { id: "all", label: "All" },
  { id: "running", label: "Running" },
  { id: "completed", label: "Completed" },
  { id: "failed", label: "Failed" },
];

// Mock data for tasks
const mockTasks: Task[] = [
  {
    id: "1",
    name: "Analyze codebase structure",
    description: "Scanning project files and analyzing the overall architecture and dependencies.",
    status: "running",
    progress: 65,
    createdAt: "10:30",
    logs: [
      "[10:30:15] Starting codebase analysis...",
      "[10:30:18] Found 245 files to analyze",
      "[10:30:25] Analyzing src/components/...",
      "[10:30:32] Analyzing src/utils/...",
      "[10:30:45] Progress: 65% complete",
    ],
  },
  {
    id: "2",
    name: "Generate API documentation",
    description: "Extracting API endpoints and generating documentation in Markdown format.",
    status: "running",
    progress: 30,
    createdAt: "10:45",
    logs: [
      "[10:45:00] Starting documentation generation...",
      "[10:45:05] Parsing API routes...",
      "[10:45:15] Found 12 endpoints",
      "[10:45:20] Generating markdown...",
    ],
  },
  {
    id: "3",
    name: "Setup project skeleton",
    description: "Initialized the project structure with base configuration files.",
    status: "completed",
    progress: 100,
    createdAt: "Yesterday",
    logs: [
      "[Yesterday 09:00] Creating project directory...",
      "[Yesterday 09:01] Initializing package.json...",
      "[Yesterday 09:02] Setting up TypeScript config...",
      "[Yesterday 09:05] Project skeleton created successfully!",
    ],
  },
  {
    id: "4",
    name: "Implement Settings UI",
    description: "Built the settings panel with API key management, model selection, and theme options.",
    status: "completed",
    progress: 100,
    createdAt: "Yesterday",
    logs: [
      "[Yesterday 14:00] Creating Settings component...",
      "[Yesterday 14:15] Adding API keys section...",
      "[Yesterday 14:30] Adding theme and language options...",
      "[Yesterday 14:45] Settings UI completed!",
    ],
  },
  {
    id: "5",
    name: "Run tests",
    description: "Execute unit tests for all components.",
    status: "failed",
    progress: 45,
    createdAt: "09:15",
    error: "Connection timeout: Failed to connect to test server after 30000ms",
    logs: [
      "[09:15:00] Starting test runner...",
      "[09:15:05] Loading test files...",
      "[09:15:10] Running 24 tests...",
      "[09:15:20] Error: Connection timeout",
      "[09:15:20] Failed to connect to test server after 30000ms",
    ],
  },
];

// Mock data for cron tasks
const mockCronTasks: CronTask[] = [
  {
    id: "1",
    name: "Daily backup",
    schedule: "0 2 * * *",
    scheduleDisplay: "Every day at 2:00 AM",
    enabled: true,
    lastRun: "Today 02:00",
    nextRun: "Tomorrow 02:00",
  },
  {
    id: "2",
    name: "Weekly report",
    schedule: "0 9 * * 1",
    scheduleDisplay: "Every Monday at 9:00 AM",
    enabled: true,
    lastRun: "Last Monday 09:00",
    nextRun: "Next Monday 09:00",
  },
  {
    id: "3",
    name: "Cache cleanup",
    schedule: "0 */6 * * *",
    scheduleDisplay: "Every 6 hours",
    enabled: false,
  },
];

interface TasksPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

export function TasksPanel({ isOpen, onClose }: TasksPanelProps) {
  const [activeFilter, setActiveFilter] = useState("all");
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [tasks, setTasks] = useState<Task[]>(mockTasks);
  const [cronTasks, setCronTasks] = useState<CronTask[]>(mockCronTasks);
  const [activeTab, setActiveTab] = useState<"tasks" | "cron">("tasks");
  const [showCronEditor, setShowCronEditor] = useState(false);
  const [editingCron, setEditingCron] = useState<CronTask | null>(null);
  const [cronForm, setCronForm] = useState({
    name: "",
    schedule: "",
  });

  // Filter tasks based on active filter
  const filteredTasks = tasks.filter((task) => {
    if (activeFilter === "all") return true;
    return task.status === activeFilter;
  });

  // Get task counts
  const runningCount = tasks.filter((t) => t.status === "running").length;

  // Handle cancel task
  const handleCancelTask = (taskId: string) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId ? { ...t, status: "failed" as TaskStatus, error: "Cancelled by user" } : t
      )
    );
    if (selectedTask?.id === taskId) {
      setSelectedTask(null);
    }
  };

  // Handle retry task
  const handleRetryTask = (taskId: string) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? { ...t, status: "running" as TaskStatus, progress: 0, error: undefined, logs: ["[" + new Date().toLocaleTimeString() + "] Retrying task..."] }
          : t
      )
    );
  };

  // Handle clear task
  const handleClearTask = (taskId: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
    if (selectedTask?.id === taskId) {
      setSelectedTask(null);
    }
  };

  // Handle toggle cron task
  const handleToggleCron = (taskId: string) => {
    setCronTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, enabled: !t.enabled } : t))
    );
  };

  // Handle delete cron task
  const handleDeleteCron = (taskId: string) => {
    setCronTasks((prev) => prev.filter((t) => t.id !== taskId));
  };

  // Handle save cron task
  const handleSaveCron = () => {
    if (!cronForm.name || !cronForm.schedule) return;

    if (editingCron) {
      // Update existing
      setCronTasks((prev) =>
        prev.map((t) =>
          t.id === editingCron.id
            ? { ...t, name: cronForm.name, schedule: cronForm.schedule, scheduleDisplay: cronForm.schedule }
            : t
        )
      );
    } else {
      // Create new
      const newCron: CronTask = {
        id: Date.now().toString(),
        name: cronForm.name,
        schedule: cronForm.schedule,
        scheduleDisplay: cronForm.schedule,
        enabled: true,
      };
      setCronTasks((prev) => [...prev, newCron]);
    }

    setShowCronEditor(false);
    setEditingCron(null);
    setCronForm({ name: "", schedule: "" });
  };

  // Open cron editor
  const openCronEditor = (cron?: CronTask) => {
    if (cron) {
      setEditingCron(cron);
      setCronForm({ name: cron.name, schedule: cron.schedule });
    } else {
      setEditingCron(null);
      setCronForm({ name: "", schedule: "" });
    }
    setShowCronEditor(true);
  };

  // Get status icon
  const getStatusIcon = (status: TaskStatus) => {
    switch (status) {
      case "running":
        return <Play className="h-4 w-4 text-blue-500" />;
      case "completed":
        return <CheckCircle className="h-4 w-4 text-success" />;
      case "failed":
        return <XCircle className="h-4 w-4 text-red-500" />;
      default:
        return <Clock className="h-4 w-4 text-text-tertiary" />;
    }
  };

  // Get status color class
  const getStatusColor = (status: TaskStatus) => {
    switch (status) {
      case "running":
        return "text-blue-500";
      case "completed":
        return "text-success";
      case "failed":
        return "text-red-500";
      default:
        return "text-text-tertiary";
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="flex h-[80vh] w-[900px] max-w-[95vw] overflow-hidden rounded-xl bg-bg-primary shadow-2xl">
        {/* Left Panel - Task List */}
        <div className="flex w-80 flex-col border-r border-border bg-bg-secondary">
          {/* Header */}
          <div className="flex h-14 items-center justify-between border-b border-border px-4">
            <div className="flex items-center gap-2">
              <ListTodo className="h-5 w-5 text-text-primary" />
              <h2 className="text-lg font-semibold text-text-primary">Tasks</h2>
              {runningCount > 0 && (
                <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-600">
                  {runningCount} running
                </span>
              )}
            </div>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-text-tertiary transition-colors hover:bg-gray-200 hover:text-text-primary"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Tabs */}
          <div className="flex border-b border-border">
            <button
              onClick={() => setActiveTab("tasks")}
              className={`flex-1 px-4 py-3 text-sm font-medium transition-colors ${
                activeTab === "tasks"
                  ? "border-b-2 border-black text-text-primary"
                  : "text-text-secondary hover:text-text-primary"
              }`}
            >
              Tasks
            </button>
            <button
              onClick={() => setActiveTab("cron")}
              className={`flex-1 px-4 py-3 text-sm font-medium transition-colors ${
                activeTab === "cron"
                  ? "border-b-2 border-black text-text-primary"
                  : "text-text-secondary hover:text-text-primary"
              }`}
            >
              Scheduled
            </button>
          </div>

          {/* Tasks Tab Content */}
          {activeTab === "tasks" && (
            <>
              {/* Filter */}
              <div className="flex gap-1 p-3">
                {filterOptions.map((filter) => (
                  <button
                    key={filter.id}
                    onClick={() => setActiveFilter(filter.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                      activeFilter === filter.id
                        ? "bg-black text-white"
                        : "bg-gray-100 text-text-secondary hover:bg-gray-200 hover:text-text-primary"
                    }`}
                  >
                    {filter.label}
                  </button>
                ))}
              </div>

              {/* Task List */}
              <div className="flex-1 overflow-y-auto p-2">
                {filteredTasks.length === 0 ? (
                  <div className="flex h-32 items-center justify-center text-sm text-text-tertiary">
                    No tasks found
                  </div>
                ) : (
                  <div className="space-y-1">
                    {filteredTasks.map((task) => (
                      <button
                        key={task.id}
                        onClick={() => setSelectedTask(task)}
                        className={`flex w-full items-start gap-3 rounded-lg p-3 text-left transition-colors ${
                          selectedTask?.id === task.id
                            ? "bg-gray-200"
                            : "hover:bg-gray-100"
                        }`}
                      >
                        <div className="mt-0.5">{getStatusIcon(task.status)}</div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-sm font-medium text-text-primary">
                              {task.name}
                            </span>
                            <span className="shrink-0 text-xs text-text-tertiary">
                              {task.createdAt}
                            </span>
                          </div>
                          {task.status === "running" && (
                            <div className="mt-2">
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-gray-200">
                                <div
                                  className="h-full rounded-full bg-success transition-all"
                                  style={{ width: `${task.progress}%` }}
                                />
                              </div>
                              <span className="mt-1 text-xs text-text-tertiary">
                                {task.progress}%
                              </span>
                            </div>
                          )}
                          {task.status === "failed" && task.error && (
                            <div className="mt-1 flex items-center gap-1 text-xs text-red-500">
                              <AlertCircle className="h-3 w-3" />
                              <span className="truncate">{task.error.split(":")[0]}</span>
                            </div>
                          )}
                        </div>
                        <ChevronRight className="h-4 w-4 shrink-0 text-text-tertiary" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {/* Cron Tab Content */}
          {activeTab === "cron" && (
            <>
              {/* Add Button */}
              <div className="p-3">
                <button
                  onClick={() => openCronEditor()}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-gray-300 py-2 text-sm text-text-secondary transition-colors hover:border-gray-400 hover:text-text-primary"
                >
                  <Plus className="h-4 w-4" />
                  Add Scheduled Task
                </button>
              </div>

              {/* Cron List */}
              <div className="flex-1 overflow-y-auto p-2">
                {cronTasks.length === 0 ? (
                  <div className="flex h-32 items-center justify-center text-sm text-text-tertiary">
                    No scheduled tasks
                  </div>
                ) : (
                  <div className="space-y-1">
                    {cronTasks.map((cron) => (
                      <div
                        key={cron.id}
                        className="rounded-lg p-3 transition-colors hover:bg-gray-100"
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex items-center gap-2">
                            <Repeat className="h-4 w-4 text-text-tertiary" />
                            <span className="text-sm font-medium text-text-primary">
                              {cron.name}
                            </span>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => openCronEditor(cron)}
                              className="rounded p-1 text-text-tertiary hover:bg-gray-200 hover:text-text-primary"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteCron(cron.id)}
                              className="rounded p-1 text-text-tertiary hover:bg-gray-200 hover:text-red-500"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                        <div className="mt-1 flex items-center gap-1 text-xs text-text-tertiary">
                          <Calendar className="h-3 w-3" />
                          <span>{cron.scheduleDisplay}</span>
                        </div>
                        <div className="mt-2 flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => handleToggleCron(cron.id)}
                              className={`relative h-5 w-9 rounded-full transition-colors ${
                                cron.enabled ? "bg-success" : "bg-gray-300"
                              }`}
                            >
                              <div
                                className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${
                                  cron.enabled ? "left-4" : "left-0.5"
                                }`}
                              />
                            </button>
                            <span className="text-xs text-text-secondary">
                              {cron.enabled ? "Enabled" : "Disabled"}
                            </span>
                          </div>
                          {cron.nextRun && (
                            <span className="text-xs text-text-tertiary">
                              Next: {cron.nextRun}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Right Panel - Task Detail or Cron Editor */}
        <div className="flex flex-1 flex-col">
          {showCronEditor ? (
            <>
              {/* Cron Editor Header */}
              <div className="flex h-14 items-center border-b border-border px-6">
                <h3 className="text-base font-medium text-text-primary">
                  {editingCron ? "Edit Scheduled Task" : "New Scheduled Task"}
                </h3>
              </div>

              {/* Cron Editor Content */}
              <div className="flex-1 overflow-y-auto p-6">
                <div className="max-w-lg space-y-4">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-text-primary">
                      Task Name
                    </label>
                    <input
                      type="text"
                      value={cronForm.name}
                      onChange={(e) => setCronForm((prev) => ({ ...prev, name: e.target.value }))}
                      placeholder="e.g., Daily backup"
                      className="w-full rounded-lg border border-border bg-bg-tertiary px-3 py-2 text-sm text-text-primary outline-none focus:border-gray-400 focus:ring-1 focus:ring-gray-400"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-text-primary">
                      Schedule (Cron Expression)
                    </label>
                    <input
                      type="text"
                      value={cronForm.schedule}
                      onChange={(e) => setCronForm((prev) => ({ ...prev, schedule: e.target.value }))}
                      placeholder="e.g., 0 2 * * * (every day at 2:00 AM)"
                      className="w-full rounded-lg border border-border bg-bg-tertiary px-3 py-2 text-sm text-text-primary outline-none focus:border-gray-400 focus:ring-1 focus:ring-gray-400"
                    />
                    <div className="mt-2 rounded-lg bg-gray-50 p-3">
                      <p className="text-xs font-medium text-text-secondary">Common patterns:</p>
                      <ul className="mt-1 space-y-1 text-xs text-text-tertiary">
                        <li><code className="rounded bg-gray-200 px-1">0 * * * *</code> - Every hour</li>
                        <li><code className="rounded bg-gray-200 px-1">0 9 * * *</code> - Every day at 9:00 AM</li>
                        <li><code className="rounded bg-gray-200 px-1">0 9 * * 1</code> - Every Monday at 9:00 AM</li>
                        <li><code className="rounded bg-gray-200 px-1">0 0 1 * *</code> - First day of every month</li>
                      </ul>
                    </div>
                  </div>
                </div>
              </div>

              {/* Cron Editor Footer */}
              <div className="flex h-16 items-center justify-end gap-3 border-t border-border px-6">
                <button
                  onClick={() => {
                    setShowCronEditor(false);
                    setEditingCron(null);
                  }}
                  className="rounded-lg px-4 py-2 text-sm font-medium text-text-secondary transition-colors hover:bg-gray-100 hover:text-text-primary"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveCron}
                  disabled={!cronForm.name || !cronForm.schedule}
                  className="rounded-lg bg-black px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-gray-800 disabled:opacity-50"
                >
                  {editingCron ? "Save Changes" : "Create Task"}
                </button>
              </div>
            </>
          ) : selectedTask ? (
            <>
              {/* Task Detail Header */}
              <div className="flex h-14 items-center justify-between border-b border-border px-6">
                <h3 className="text-base font-medium text-text-primary">{selectedTask.name}</h3>
                <div className={`flex items-center gap-1.5 text-sm ${getStatusColor(selectedTask.status)}`}>
                  {getStatusIcon(selectedTask.status)}
                  <span className="capitalize">{selectedTask.status}</span>
                </div>
              </div>

              {/* Task Detail Content */}
              <div className="flex-1 overflow-y-auto p-6">
                <div className="space-y-6">
                  {/* Description */}
                  <div>
                    <h4 className="mb-2 text-sm font-medium text-text-primary">Description</h4>
                    <p className="text-sm text-text-secondary">{selectedTask.description}</p>
                  </div>

                  {/* Progress */}
                  {selectedTask.status === "running" && (
                    <div>
                      <h4 className="mb-2 text-sm font-medium text-text-primary">Progress</h4>
                      <div className="flex items-center gap-3">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-gray-200">
                          <div
                            className="h-full rounded-full bg-success transition-all"
                            style={{ width: `${selectedTask.progress}%` }}
                          />
                        </div>
                        <span className="text-sm font-medium text-text-primary">
                          {selectedTask.progress}%
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Error */}
                  {selectedTask.status === "failed" && selectedTask.error && (
                    <div className="rounded-lg border border-red-200 bg-red-50 p-4">
                      <div className="flex items-center gap-2 font-medium text-red-700">
                        <AlertCircle className="h-4 w-4" />
                        <span>Error</span>
                      </div>
                      <p className="mt-2 text-sm text-red-600">{selectedTask.error}</p>
                    </div>
                  )}

                  {/* Logs */}
                  {selectedTask.logs && selectedTask.logs.length > 0 && (
                    <div>
                      <h4 className="mb-2 text-sm font-medium text-text-primary">Output Log</h4>
                      <div className="rounded-lg border border-border bg-bg-secondary p-3 font-mono text-xs">
                        {selectedTask.logs.map((log, index) => (
                          <div key={index} className="text-text-secondary">
                            {log}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Metadata */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="rounded-lg border border-border p-3">
                      <span className="text-xs text-text-tertiary">Created</span>
                      <p className="mt-1 text-sm text-text-primary">{selectedTask.createdAt}</p>
                    </div>
                    <div className="rounded-lg border border-border p-3">
                      <span className="text-xs text-text-tertiary">Status</span>
                      <p className="mt-1 text-sm capitalize text-text-primary">{selectedTask.status}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Task Detail Footer */}
              <div className="flex h-16 items-center justify-end gap-3 border-t border-border px-6">
                {selectedTask.status === "running" && (
                  <button
                    onClick={() => handleCancelTask(selectedTask.id)}
                    className="flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium text-text-secondary transition-colors hover:bg-gray-100 hover:text-text-primary"
                  >
                    <X className="h-4 w-4" />
                    Cancel Task
                  </button>
                )}
                {selectedTask.status === "failed" && (
                  <button
                    onClick={() => handleRetryTask(selectedTask.id)}
                    className="flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium text-text-secondary transition-colors hover:bg-gray-100 hover:text-text-primary"
                  >
                    <RefreshCw className="h-4 w-4" />
                    Retry
                  </button>
                )}
                {(selectedTask.status === "completed" || selectedTask.status === "failed") && (
                  <button
                    onClick={() => handleClearTask(selectedTask.id)}
                    className="flex items-center gap-2 rounded-lg bg-black px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-gray-800"
                  >
                    <Trash2 className="h-4 w-4" />
                    Clear
                  </button>
                )}
              </div>
            </>
          ) : (
            /* Empty State */
            <div className="flex flex-1 items-center justify-center">
              <div className="text-center">
                <ListTodo className="mx-auto h-12 w-12 text-text-tertiary" />
                <p className="mt-4 text-sm text-text-secondary">
                  Select a task to view details
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
