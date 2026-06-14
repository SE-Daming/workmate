/**
 * Memory module - SQLite-based storage for Workmate
 *
 * This module provides persistent storage using SQLite (via sql.js):
 * - Conversation management
 * - Message history
 * - Settings persistence
 * - Project context
 */

export {
  MemoryStore,
  createMemoryStore,
  generateId,
  generateConversationId,
  generateMessageId,
  type ConversationRow,
  type MessageRow,
  type SettingsRow,
  type MemoryConfig,
} from "./store";
