/**
 * Memory service for Electron main process
 * Handles database operations via IPC
 */
import { ipcMain, app } from "electron";
import { join, dirname, basename } from "path";
import {
  MemoryStore,
  createMemoryStore,
  generateConversationId,
  generateMessageId,
  type ConversationRow,
} from "@workmate/core/memory";
import type { ChatMessage, Conversation, AppSettings } from "@workmate/core/types";

// Singleton memory store
let memoryStore: MemoryStore | null = null;

/**
 * Get the database path
 */
function getDbPath(): string {
  const userDataPath = app.getPath("userData");
  return join(userDataPath, "workmate.db");
}

/**
 * Get the WASM file path
 */
function getWasmPath(): string {
  // In production, it's in the resources directory
  if (app.isPackaged) {
    return join(process.resourcesPath, "sql-wasm.wasm");
  }

  // In development, the WASM file is copied to apps/desktop/out/sql-wasm.wasm
  // app.getAppPath() returns: E:\projects\workmate\apps\desktop
  const appPath = app.getAppPath();
  console.log("[MemoryService] App path:", appPath);

  // WASM file is in out directory
  const wasmPath = join(appPath, "out", "sql-wasm.wasm");
  console.log("[MemoryService] WASM path:", wasmPath);

  return wasmPath;
}

/**
 * Initialize the memory store
 */
async function initializeStore(): Promise<MemoryStore> {
  if (!memoryStore) {
    const wasmPath = getWasmPath();
    console.log("[MemoryService] Initializing store with WASM path:", wasmPath);

    memoryStore = await createMemoryStore({
      dbPath: getDbPath(),
      wasmPath: wasmPath,
      autosave: true,
      autosaveInterval: 5000,
    });
  }
  return memoryStore;
}

/**
 * Get the memory store (throws if not initialized)
 */
function getStore(): MemoryStore {
  if (!memoryStore) {
    throw new Error("Memory store not initialized");
  }
  return memoryStore;
}

/**
 * Register IPC handlers for memory operations
 */
export function registerMemoryHandlers(): void {
  // Initialize
  ipcMain.handle("memory:initialize", async () => {
    await initializeStore();
    return true;
  });

  // ============================================================================
  // Conversation Operations
  // ============================================================================

  // Create conversation
  ipcMain.handle(
    "memory:createConversation",
    async (_event, { title, model, systemPrompt }: {
      title: string;
      model: string;
      systemPrompt?: string;
    }) => {
      const store = getStore();
      const conversation: Conversation = {
        id: generateConversationId(),
        title,
        model,
        systemPrompt,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        messages: [],
      };
      store.createConversation(conversation);
      return conversation;
    }
  );

  // Get conversation
  ipcMain.handle(
    "memory:getConversation",
    async (_event, { id }: { id: string }) => {
      const store = getStore();
      return store.getConversation(id);
    }
  );

  // Update conversation
  ipcMain.handle(
    "memory:updateConversation",
    async (_event, { id, updates }: {
      id: string;
      updates: Partial<Pick<Conversation, "title" | "model" | "systemPrompt">>;
    }) => {
      const store = getStore();
      store.updateConversation(id, updates);
      return true;
    }
  );

  // Delete conversation
  ipcMain.handle(
    "memory:deleteConversation",
    async (_event, { id }: { id: string }) => {
      const store = getStore();
      store.deleteConversation(id);
      return true;
    }
  );

  // List conversations
  ipcMain.handle(
    "memory:listConversations",
    async (_event, { limit, offset }: { limit?: number; offset?: number }) => {
      const store = getStore();
      return store.listConversations(limit, offset);
    }
  );

  // Search conversations
  ipcMain.handle(
    "memory:searchConversations",
    async (_event, { query }: { query: string }) => {
      const store = getStore();
      return store.searchConversations(query);
    }
  );

  // ============================================================================
  // Message Operations
  // ============================================================================

  // Add message
  ipcMain.handle(
    "memory:addMessage",
    async (_event, { conversationId, message }: {
      conversationId: string;
      message: Omit<ChatMessage, "id" | "timestamp">;
    }) => {
      const store = getStore();
      const fullMessage: ChatMessage = {
        ...message,
        id: generateMessageId(),
        timestamp: Date.now(),
      };
      store.addMessage(conversationId, fullMessage);
      return fullMessage;
    }
  );

  // Get messages
  ipcMain.handle(
    "memory:getMessages",
    async (_event, { conversationId }: { conversationId: string }) => {
      const store = getStore();
      return store.getMessages(conversationId);
    }
  );

  // Update message
  ipcMain.handle(
    "memory:updateMessage",
    async (_event, { messageId, content }: {
      messageId: string;
      content: string;
    }) => {
      const store = getStore();
      store.updateMessage(messageId, content);
      return true;
    }
  );

  // Delete message
  ipcMain.handle(
    "memory:deleteMessage",
    async (_event, { messageId }: { messageId: string }) => {
      const store = getStore();
      store.deleteMessage(messageId);
      return true;
    }
  );

  // Clear messages
  ipcMain.handle(
    "memory:clearMessages",
    async (_event, { conversationId }: { conversationId: string }) => {
      const store = getStore();
      store.clearMessages(conversationId);
      return true;
    }
  );

  // ============================================================================
  // Settings Operations
  // ============================================================================

  // Get setting
  ipcMain.handle(
    "memory:getSetting",
    async (_event, { key }: { key: string }) => {
      const store = getStore();
      return store.getSetting(key);
    }
  );

  // Set setting
  ipcMain.handle(
    "memory:setSetting",
    async (_event, { key, value }: { key: string; value: unknown }) => {
      const store = getStore();
      store.setSetting(key, value);
      return true;
    }
  );

  // Delete setting
  ipcMain.handle(
    "memory:deleteSetting",
    async (_event, { key }: { key: string }) => {
      const store = getStore();
      store.deleteSetting(key);
      return true;
    }
  );

  // Get all settings
  ipcMain.handle("memory:getAllSettings", async () => {
    const store = getStore();
    return store.getAllSettings();
  });

  // Load app settings
  ipcMain.handle("memory:loadAppSettings", async () => {
    const store = getStore();
    return store.loadAppSettings();
  });

  // Save app settings
  ipcMain.handle(
    "memory:saveAppSettings",
    async (_event, { settings }: { settings: AppSettings }) => {
      const store = getStore();
      store.saveAppSettings(settings);
      return true;
    }
  );

  // ============================================================================
  // Utility Operations
  // ============================================================================

  // Get stats
  ipcMain.handle("memory:getStats", async () => {
    const store = getStore();
    return store.getStats();
  });

  // Close database
  ipcMain.handle("memory:close", () => {
    if (memoryStore) {
      memoryStore.close();
      memoryStore = null;
    }
    return true;
  });
}

/**
 * Close the memory store on app quit
 */
export function setupMemoryCleanup(): void {
  app.on("will-quit", () => {
    if (memoryStore) {
      memoryStore.close();
      memoryStore = null;
    }
  });
}
