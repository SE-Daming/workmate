import { useState, useCallback } from "react";
import { Sidebar } from "./components/Sidebar";
import { MainContent } from "./components/MainContent";
import { RightPanel } from "./components/RightPanel";
import { Settings } from "./components/Settings";
import { SkillsPanel } from "./components/SkillsPanel";
import { HooksPanel } from "./components/HooksPanel";
import { PluginsPanel } from "./components/PluginsPanel";
import { IMPanel } from "./components/IMPanel";
import { MCPPanel } from "./components/MCPPanel";
import { TasksPanel } from "./components/TasksPanel";
import { SettingsProvider, useSettings } from "./contexts/SettingsContext";

function AppContent() {
  const [rightPanelOpen, setRightPanelOpen] = useState(true);
  const [activeView, setActiveView] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [skillsOpen, setSkillsOpen] = useState(false);
  const [hooksOpen, setHooksOpen] = useState(false);
  const [pluginsOpen, setPluginsOpen] = useState(false);
  const [imPanelOpen, setImPanelOpen] = useState(false);
  const [mcpOpen, setMcpOpen] = useState(false);
  const [tasksOpen, setTasksOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  // Handle navigation to different views
  const handleNavigate = (id: string) => {
    setActiveView(id);
    if (id === "skills") {
      setSkillsOpen(true);
    } else if (id === "hooks") {
      setHooksOpen(true);
    } else if (id === "plugins") {
      setPluginsOpen(true);
    } else if (id === "im") {
      setImPanelOpen(true);
    } else if (id === "mcp") {
      setMcpOpen(true);
    } else if (id === "tasks") {
      setTasksOpen(true);
    }
  };

  // Handle new chat - refresh MainContent
  const handleNewChat = useCallback(() => {
    setRefreshKey((prev) => prev + 1);
  }, []);

  // Handle conversation switch - refresh MainContent with new conversation
  const handleSelectConversation = useCallback(() => {
    setRefreshKey((prev) => prev + 1);
  }, []);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-bg-primary">
      {/* Left Sidebar - 240px */}
      <Sidebar
        onNavigate={handleNavigate}
        onOpenSettings={() => setSettingsOpen(true)}
        onNewChat={handleNewChat}
        onSelectConversation={handleSelectConversation}
      />

      {/* Main Content - Flexible */}
      <MainContent
        key={refreshKey}
        onTogglePanel={() => setRightPanelOpen(!rightPanelOpen)}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      {/* Right Panel - 280px, collapsible */}
      {rightPanelOpen && <RightPanel />}

      {/* Settings Modal */}
      <Settings isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} />

      {/* Skills Panel Modal */}
      <SkillsPanel isOpen={skillsOpen} onClose={() => setSkillsOpen(false)} />

      {/* Hooks Panel Modal */}
      <HooksPanel isOpen={hooksOpen} onClose={() => setHooksOpen(false)} />

      {/* Plugins Panel Modal */}
      <PluginsPanel isOpen={pluginsOpen} onClose={() => setPluginsOpen(false)} />

      {/* IM Panel Modal */}
      <IMPanel isOpen={imPanelOpen} onClose={() => setImPanelOpen(false)} />

      {/* MCP Panel Modal */}
      <MCPPanel isOpen={mcpOpen} onClose={() => setMcpOpen(false)} />

      {/* Tasks Panel Modal */}
      <TasksPanel isOpen={tasksOpen} onClose={() => setTasksOpen(false)} />
    </div>
  );
}

function App() {
  return (
    <SettingsProvider>
      <AppContent />
    </SettingsProvider>
  );
}

export default App;
