import { CheckCircle, Clock, FileText, Loader2 } from "lucide-react";

// Mock tasks for UI prototype
const mockTasks = [
  { id: "1", title: "Read project files", status: "completed" as const },
  { id: "2", title: "Analyze code structure", status: "completed" as const },
  { id: "3", title: "Generate implementation", status: "running" as const },
  { id: "4", title: "Write test cases", status: "pending" as const },
];

// Mock files for UI prototype
const mockFiles = [
  { id: "1", name: "useForm.ts", path: "src/hooks/useForm.ts" },
  { id: "2", name: "types.ts", path: "src/types.ts" },
  { id: "3", name: "utils.ts", path: "src/utils.ts" },
];

export function RightPanel() {
  return (
    <aside className="flex w-72 flex-col border-l border-border bg-bg-secondary">
      {/* Header */}
      <div className="flex h-14 items-center border-b border-border px-4">
        <span className="text-sm font-medium text-text-primary">Task Monitor</span>
      </div>

      {/* Tasks */}
      <div className="flex-1 overflow-y-auto p-4">
        <div className="mb-4">
          <div className="mb-2 text-xs font-medium uppercase tracking-wide text-text-tertiary">
            Current Task
          </div>
          <div className="space-y-2">
            {mockTasks.map((task) => (
              <div
                key={task.id}
                className="flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-sm"
              >
                {task.status === "completed" && (
                  <CheckCircle className="h-4 w-4 shrink-0 text-success" />
                )}
                {task.status === "running" && (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-text-secondary" />
                )}
                {task.status === "pending" && (
                  <Clock className="h-4 w-4 shrink-0 text-text-tertiary" />
                )}
                <span
                  className={
                    task.status === "pending" ? "text-text-tertiary" : "text-text-primary"
                  }
                >
                  {task.title}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Files */}
        <div>
          <div className="mb-2 text-xs font-medium uppercase tracking-wide text-text-tertiary">
            Working Files
          </div>
          <div className="space-y-1">
            {mockFiles.map((file) => (
              <button
                key={file.id}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-white"
              >
                <FileText className="h-4 w-4 shrink-0 text-text-tertiary" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-text-primary">{file.name}</div>
                  <div className="truncate text-xs text-text-tertiary">{file.path}</div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Status Footer */}
      <div className="border-t border-border p-4">
        <div className="flex items-center justify-between text-xs text-text-tertiary">
          <span>2 of 4 tasks done</span>
          <span>50%</span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-gray-200">
          <div className="h-full w-1/2 rounded-full bg-success" />
        </div>
      </div>
    </aside>
  );
}
