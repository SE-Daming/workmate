import { app, BrowserWindow, shell, nativeImage } from "electron";
import { join } from "path";
import { registerClaudeAPIHandlers } from "./claude-api";
import { registerMemoryHandlers, setupMemoryCleanup } from "./memory-service";

const isDev = !app.isPackaged;

function getIconPath(): string {
  if (isDev) {
    // Development: icon is in resources directory
    return join(__dirname, "../../resources/icon.png");
  }
  // Production: icon is bundled with the app
  return join(process.resourcesPath, "icon.png");
}

function createWindow(): void {
  // Load icon
  const icon = nativeImage.createFromPath(getIconPath());

  const mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    show: false,
    autoHideMenuBar: true,
    frame: true,
    backgroundColor: "#FFFFFF",
    titleBarStyle: "default",
    icon: icon.isEmpty() ? undefined : icon,
    webPreferences: {
      preload: join(__dirname, "../preload/index.js"),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.on("ready-to-show", () => {
    mainWindow.show();
  });

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url);
    return { action: "deny" };
  });

  // Load the app
  if (isDev && process.env["ELECTRON_RENDERER_URL"]) {
    mainWindow.loadURL(process.env["ELECTRON_RENDERER_URL"]);
  } else {
    mainWindow.loadFile(join(__dirname, "../renderer/index.html"));
  }
}

// App lifecycle
app.whenReady().then(() => {
  // Set app user model id for Windows
  app.setAppUserModelId("com.workmate");

  // Register Claude API IPC handlers
  registerClaudeAPIHandlers();

  // Register Memory handlers
  registerMemoryHandlers();

  // Setup cleanup on app quit
  setupMemoryCleanup();

  // Set dock icon for macOS
  if (process.platform === "darwin") {
    const icon = nativeImage.createFromPath(getIconPath());
    if (!icon.isEmpty()) {
      app.dock?.setIcon(icon);
    }
  }

  createWindow();

  app.on("activate", () => {
    // On macOS, re-create window when dock icon is clicked
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

// Quit when all windows are closed, except on macOS
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
