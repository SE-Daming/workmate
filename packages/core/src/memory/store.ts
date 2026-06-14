/**
 * Memory System - SQLite-based storage for Workmate
 *
 * Features:
 * - Conversation storage with metadata
 * - Message history with full-text search capability
 * - Settings persistence
 * - Project-specific context
 */

import initSqlJs, { type Database, type SqlJsStatic, type SqlValue } from "sql.js";
import { readFileSync, writeFileSync, mkdirSync, existsSync, unlinkSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { ChatMessage, Conversation, AppSettings } from "../types";

// Get current directory for ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// ============================================================================
// Types
// ============================================================================

export interface ConversationRow {
  id: string;
  title: string;
  model: string;
  system_prompt: string | null;
  created_at: number;
  updated_at: number;
  message_count: number;
}

export interface MessageRow {
  id: string;
  conversation_id: string;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: number;
  is_streaming: number;
}

export interface SettingsRow {
  key: string;
  value: string;
  updated_at: number;
}

export interface MemoryConfig {
  dbPath: string;
  wasmPath?: string;  // Optional custom path to sql-wasm.wasm
  autosave?: boolean;
  autosaveInterval?: number;
}

// ============================================================================
// Database Schema
// ============================================================================

const SCHEMA = `
-- Conversations table
CREATE TABLE IF NOT EXISTS conversations (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  model TEXT NOT NULL,
  system_prompt TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

-- Messages table
CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('user', 'assistant', 'system')),
  content TEXT NOT NULL,
  timestamp INTEGER NOT NULL,
  is_streaming INTEGER DEFAULT 0,
  FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
);

-- Settings table (key-value store)
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

-- Project context table
CREATE TABLE IF NOT EXISTS project_context (
  project_path TEXT PRIMARY KEY,
  context TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_messages_conversation_id ON messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_messages_timestamp ON messages(timestamp);
CREATE INDEX IF NOT EXISTS idx_conversations_updated_at ON conversations(updated_at);
`;

// ============================================================================
// MemoryStore Class
// ============================================================================

/**
 * SQLite-based memory store for persistent storage
 */
export class MemoryStore {
  private db: Database | null = null;
  private SQL: SqlJsStatic | null = null;
  private dbPath: string;
  private wasmPath?: string;
  private autosave: boolean;
  private autosaveInterval: number;
  private autosaveTimer: ReturnType<typeof setInterval> | null = null;
  private isDirty = false;

  constructor(config: MemoryConfig) {
    this.dbPath = config.dbPath;
    this.wasmPath = config.wasmPath;
    this.autosave = config.autosave ?? true;
    this.autosaveInterval = config.autosaveInterval ?? 5000;
  }

  /**
   * Initialize the database
   */
  async initialize(): Promise<void> {
    // Find and load the WASM file
    let wasmBinary: Uint8Array | undefined;

    console.log("[Memory] Config wasmPath:", this.wasmPath);

    // Build list of possible paths - prioritize custom path from config
    const possiblePaths: string[] = [];

    if (this.wasmPath) {
      possiblePaths.push(this.wasmPath);
    }

    // Add fallback paths
    possiblePaths.push(
      join(__dirname, "sql-wasm.wasm"),
      join(__dirname, "..", "sql-wasm.wasm"),
      join(__dirname, "..", "..", "sql-wasm.wasm"),
    );

    console.log("[Memory] Searching for WASM file in:", possiblePaths);

    for (const wasmPath of possiblePaths) {
      console.log("[Memory] Checking:", wasmPath, "exists:", existsSync(wasmPath));
      if (existsSync(wasmPath)) {
        console.log("[Memory] Found WASM file at:", wasmPath);
        try {
          wasmBinary = new Uint8Array(readFileSync(wasmPath));
          break;
        } catch (err) {
          console.error("[Memory] Failed to read WASM file:", err);
        }
      }
    }

    if (!wasmBinary) {
      console.error("[Memory] WASM file not found in any location. SQL.js will likely fail.");
    }

    // Initialize SQL.js
    try {
      if (wasmBinary) {
        this.SQL = await initSqlJs({ wasmBinary });
        console.log("[Memory] SQL.js initialized successfully with WASM binary");
      } else {
        // This will likely fail, but let's try
        this.SQL = await initSqlJs();
        console.log("[Memory] SQL.js initialized with default config");
      }
    } catch (err) {
      console.error("[Memory] Failed to initialize SQL.js:", err);
      throw new Error(`Failed to initialize SQL.js: ${err instanceof Error ? err.message : String(err)}`);
    }

    // Ensure directory exists
    const dbDir = dirname(this.dbPath);
    if (!existsSync(dbDir)) {
      mkdirSync(dbDir, { recursive: true });
    }

    // Try to load existing database
    if (existsSync(this.dbPath)) {
      try {
        const buffer = readFileSync(this.dbPath);
        this.db = new this.SQL.Database(buffer);
        console.log("[Memory] Loaded existing database from:", this.dbPath);
      } catch (error) {
        console.error("[Memory] Failed to load existing database, creating new one:", error);
        this.db = new this.SQL.Database();
      }
    } else {
      this.db = new this.SQL.Database();
      console.log("[Memory] Created new database at:", this.dbPath);
    }

    // Run schema
    this.db.run(SCHEMA);

    // Save initial state
    this.save();

    // Start autosave if enabled
    if (this.autosave) {
      this.startAutosave();
    }

    console.log("[Memory] Memory store initialized successfully");
  }

  /**
   * Save database to disk
   */
  save(): void {
    if (!this.db) return;

    try {
      const data = this.db.export();
      const buffer = Buffer.from(data);
      writeFileSync(this.dbPath, buffer);
      this.isDirty = false;
    } catch (error) {
      console.error("[Memory] Failed to save database:", error);
    }
  }

  /**
   * Mark database as dirty for autosave
   */
  private markDirty(): void {
    this.isDirty = true;
    if (!this.autosave) {
      this.save();
    }
  }

  /**
   * Start autosave timer
   */
  private startAutosave(): void {
    if (this.autosaveTimer) return;

    this.autosaveTimer = setInterval(() => {
      if (this.isDirty) {
        this.save();
      }
    }, this.autosaveInterval);
  }

  /**
   * Stop autosave timer
   */
  stopAutosave(): void {
    if (this.autosaveTimer) {
      clearInterval(this.autosaveTimer);
      this.autosaveTimer = null;
    }
  }

  /**
   * Close the database
   */
  close(): void {
    this.stopAutosave();
    if (this.isDirty) {
      this.save();
    }
    this.db?.close();
    this.db = null;
  }

  /**
   * Delete the database file
   */
  deleteDatabase(): void {
    this.close();
    if (existsSync(this.dbPath)) {
      unlinkSync(this.dbPath);
    }
  }

  // ============================================================================
  // Conversation Operations
  // ============================================================================

  /**
   * Create a new conversation
   */
  createConversation(conversation: Conversation): void {
    if (!this.db) throw new Error("Database not initialized");

    const stmt = this.db.prepare(`
      INSERT INTO conversations (id, title, model, system_prompt, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    stmt.run([
      conversation.id,
      conversation.title,
      conversation.model,
      conversation.systemPrompt ?? null,
      conversation.createdAt,
      conversation.updatedAt,
    ]);
    stmt.free();

    // Insert messages if any
    for (const message of conversation.messages) {
      this.addMessage(conversation.id, message);
    }

    this.markDirty();
  }

  /**
   * Get a conversation by ID
   */
  getConversation(id: string): Conversation | null {
    if (!this.db) throw new Error("Database not initialized");

    const stmt = this.db.prepare(`
      SELECT * FROM conversations WHERE id = ?
    `);
    stmt.bind([id]);

    if (!stmt.step()) {
      stmt.free();
      return null;
    }

    const row = stmt.getAsObject() as unknown as ConversationRow;
    stmt.free();

    // Get messages
    const messages = this.getMessages(id);

    return {
      id: row.id,
      title: row.title,
      model: row.model,
      systemPrompt: row.system_prompt ?? undefined,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      messages,
    };
  }

  /**
   * Update conversation metadata
   */
  updateConversation(id: string, updates: Partial<Pick<Conversation, "title" | "model" | "systemPrompt">>): void {
    if (!this.db) throw new Error("Database not initialized");

    const setClauses: string[] = [];
    const values: (string | number | null)[] = [];

    if (updates.title !== undefined) {
      setClauses.push("title = ?");
      values.push(updates.title);
    }
    if (updates.model !== undefined) {
      setClauses.push("model = ?");
      values.push(updates.model);
    }
    if (updates.systemPrompt !== undefined) {
      setClauses.push("system_prompt = ?");
      values.push(updates.systemPrompt ?? null);
    }

    if (setClauses.length === 0) return;

    setClauses.push("updated_at = ?");
    values.push(Date.now());
    values.push(id);

    const stmt = this.db.prepare(`
      UPDATE conversations SET ${setClauses.join(", ")} WHERE id = ?
    `);
    stmt.run(values);
    stmt.free();

    this.markDirty();
  }

  /**
   * Delete a conversation and all its messages
   */
  deleteConversation(id: string): void {
    if (!this.db) throw new Error("Database not initialized");

    // SQLite will cascade delete messages due to foreign key
    const stmt = this.db.prepare("DELETE FROM conversations WHERE id = ?");
    stmt.run([id]);
    stmt.free();

    this.markDirty();
  }

  /**
   * List all conversations (without messages)
   */
  listConversations(limit = 100, offset = 0): Conversation[] {
    if (!this.db) throw new Error("Database not initialized");

    const stmt = this.db.prepare(`
      SELECT * FROM conversations
      ORDER BY updated_at DESC
      LIMIT ? OFFSET ?
    `);
    stmt.bind([limit, offset]);

    const conversations: Conversation[] = [];
    while (stmt.step()) {
      const row = stmt.getAsObject() as unknown as ConversationRow;
      conversations.push({
        id: row.id,
        title: row.title,
        model: row.model,
        systemPrompt: row.system_prompt ?? undefined,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        messages: [], // Don't load messages for list
      });
    }
    stmt.free();

    return conversations;
  }

  /**
   * Search conversations by title
   */
  searchConversations(query: string): Conversation[] {
    if (!this.db) throw new Error("Database not initialized");

    const stmt = this.db.prepare(`
      SELECT * FROM conversations
      WHERE title LIKE ?
      ORDER BY updated_at DESC
    `);
    stmt.bind([`%${query}%`]);

    const conversations: Conversation[] = [];
    while (stmt.step()) {
      const row = stmt.getAsObject() as unknown as ConversationRow;
      conversations.push({
        id: row.id,
        title: row.title,
        model: row.model,
        systemPrompt: row.system_prompt ?? undefined,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        messages: [],
      });
    }
    stmt.free();

    return conversations;
  }

  // ============================================================================
  // Message Operations
  // ============================================================================

  /**
   * Add a message to a conversation
   */
  addMessage(conversationId: string, message: ChatMessage): void {
    if (!this.db) throw new Error("Database not initialized");

    const content = typeof message.content === "string"
      ? message.content
      : JSON.stringify(message.content);

    const stmt = this.db.prepare(`
      INSERT INTO messages (id, conversation_id, role, content, timestamp, is_streaming)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    stmt.run([
      message.id,
      conversationId,
      message.role,
      content,
      message.timestamp,
      message.isStreaming ? 1 : 0,
    ]);
    stmt.free();

    // Update conversation timestamp
    this.updateConversationTimestamp(conversationId);

    this.markDirty();
  }

  /**
   * Get all messages for a conversation
   */
  getMessages(conversationId: string): ChatMessage[] {
    if (!this.db) throw new Error("Database not initialized");

    const stmt = this.db.prepare(`
      SELECT * FROM messages
      WHERE conversation_id = ?
      ORDER BY timestamp ASC
    `);
    stmt.bind([conversationId]);

    const messages: ChatMessage[] = [];
    while (stmt.step()) {
      const row = stmt.getAsObject() as unknown as MessageRow;
      messages.push({
        id: row.id,
        role: row.role,
        content: row.content,
        timestamp: row.timestamp,
        isStreaming: row.is_streaming === 1,
      });
    }
    stmt.free();

    return messages;
  }

  /**
   * Update message content
   */
  updateMessage(messageId: string, content: string): void {
    if (!this.db) throw new Error("Database not initialized");

    const stmt = this.db.prepare(`
      UPDATE messages SET content = ? WHERE id = ?
    `);
    stmt.run([content, messageId]);
    stmt.free();

    this.markDirty();
  }

  /**
   * Delete a message
   */
  deleteMessage(messageId: string): void {
    if (!this.db) throw new Error("Database not initialized");

    const stmt = this.db.prepare("DELETE FROM messages WHERE id = ?");
    stmt.run([messageId]);
    stmt.free();

    this.markDirty();
  }

  /**
   * Delete all messages from a conversation
   */
  clearMessages(conversationId: string): void {
    if (!this.db) throw new Error("Database not initialized");

    const stmt = this.db.prepare("DELETE FROM messages WHERE conversation_id = ?");
    stmt.run([conversationId]);
    stmt.free();

    this.updateConversationTimestamp(conversationId);
    this.markDirty();
  }

  /**
   * Update conversation timestamp
   */
  private updateConversationTimestamp(conversationId: string): void {
    if (!this.db) throw new Error("Database not initialized");

    const stmt = this.db.prepare(`
      UPDATE conversations SET updated_at = ? WHERE id = ?
    `);
    stmt.run([Date.now(), conversationId]);
    stmt.free();
  }

  // ============================================================================
  // Settings Operations
  // ============================================================================

  /**
   * Save a setting
   */
  setSetting(key: string, value: unknown): void {
    if (!this.db) throw new Error("Database not initialized");

    const valueStr = JSON.stringify(value);
    const stmt = this.db.prepare(`
      INSERT OR REPLACE INTO settings (key, value, updated_at)
      VALUES (?, ?, ?)
    `);
    stmt.run([key, valueStr, Date.now()]);
    stmt.free();

    this.markDirty();
  }

  /**
   * Get a setting
   */
  getSetting<T>(key: string): T | null {
    if (!this.db) throw new Error("Database not initialized");

    const stmt = this.db.prepare("SELECT value FROM settings WHERE key = ?");
    stmt.bind([key]);

    if (!stmt.step()) {
      stmt.free();
      return null;
    }

    const row = stmt.getAsObject() as unknown as SettingsRow;
    stmt.free();

    try {
      return JSON.parse(row.value) as T;
    } catch {
      return null;
    }
  }

  /**
   * Delete a setting
   */
  deleteSetting(key: string): void {
    if (!this.db) throw new Error("Database not initialized");

    const stmt = this.db.prepare("DELETE FROM settings WHERE key = ?");
    stmt.run([key]);
    stmt.free();

    this.markDirty();
  }

  /**
   * Get all settings
   */
  getAllSettings(): Record<string, unknown> {
    if (!this.db) throw new Error("Database not initialized");

    const stmt = this.db.prepare("SELECT * FROM settings");
    const settings: Record<string, unknown> = {};

    while (stmt.step()) {
      const row = stmt.getAsObject() as unknown as SettingsRow;
      try {
        settings[row.key] = JSON.parse(row.value);
      } catch {
        // Skip invalid JSON
      }
    }
    stmt.free();

    return settings;
  }

  /**
   * Load app settings
   */
  loadAppSettings(): AppSettings | null {
    return this.getSetting<AppSettings>("app_settings");
  }

  /**
   * Save app settings
   */
  saveAppSettings(settings: AppSettings): void {
    this.setSetting("app_settings", settings);
  }

  // ============================================================================
  // Project Context Operations
  // ============================================================================

  /**
   * Save project context
   */
  saveProjectContext(projectPath: string, context: string): void {
    if (!this.db) throw new Error("Database not initialized");

    const stmt = this.db.prepare(`
      INSERT OR REPLACE INTO project_context (project_path, context, updated_at)
      VALUES (?, ?, ?)
    `);
    stmt.run([projectPath, context, Date.now()]);
    stmt.free();

    this.markDirty();
  }

  /**
   * Get project context
   */
  getProjectContext(projectPath: string): string | null {
    if (!this.db) throw new Error("Database not initialized");

    const stmt = this.db.prepare(`
      SELECT context FROM project_context WHERE project_path = ?
    `);
    stmt.bind([projectPath]);

    if (!stmt.step()) {
      stmt.free();
      return null;
    }

    const row = stmt.getAsObject() as { context: string };
    stmt.free();
    return row.context;
  }

  // ============================================================================
  // Utility Methods
  // ============================================================================

  /**
   * Get database statistics
   */
  getStats(): { conversations: number; messages: number; settings: number } {
    if (!this.db) throw new Error("Database not initialized");

    const stats = { conversations: 0, messages: 0, settings: 0 };

    const convStmt = this.db.prepare("SELECT COUNT(*) as count FROM conversations");
    if (convStmt.step()) {
      stats.conversations = (convStmt.getAsObject() as { count: number }).count;
    }
    convStmt.free();

    const msgStmt = this.db.prepare("SELECT COUNT(*) as count FROM messages");
    if (msgStmt.step()) {
      stats.messages = (msgStmt.getAsObject() as { count: number }).count;
    }
    msgStmt.free();

    const setStmt = this.db.prepare("SELECT COUNT(*) as count FROM settings");
    if (setStmt.step()) {
      stats.settings = (setStmt.getAsObject() as { count: number }).count;
    }
    setStmt.free();

    return stats;
  }

  /**
   * Execute raw SQL (for advanced operations)
   */
  executeSQL(sql: string, params: unknown[] = []): unknown[] {
    if (!this.db) throw new Error("Database not initialized");

    const stmt = this.db.prepare(sql);
    if (params.length > 0) {
      stmt.bind(params as SqlValue[]);
    }

    const results: unknown[] = [];
    while (stmt.step()) {
      results.push(stmt.getAsObject());
    }
    stmt.free();

    this.markDirty();
    return results;
  }
}

// ============================================================================
// Factory Function
// ============================================================================

/**
 * Create a memory store instance
 */
export async function createMemoryStore(config: MemoryConfig): Promise<MemoryStore> {
  const store = new MemoryStore(config);
  await store.initialize();
  return store;
}

// ============================================================================
// Helpers
// ============================================================================

/**
 * Generate a unique ID
 */
export function generateId(prefix = "id"): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

/**
 * Generate a conversation ID
 */
export function generateConversationId(): string {
  return generateId("conv");
}

/**
 * Generate a message ID
 */
export function generateMessageId(): string {
  return generateId("msg");
}
