/**
 * Tests for Memory Store
 *
 * Run with: node --experimental-vm-modules node_modules/.bin/jest memory.test.ts
 * Or with bun: bun test memory.test.ts
 */

import { describe, test, expect, beforeEach, afterEach } from "bun:test";
import { MemoryStore, createMemoryStore, generateId } from "../store";
import type { Conversation, ChatMessage } from "../../types";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mkdirSync, rmSync, existsSync } from "node:fs";

describe("MemoryStore", () => {
  let store: MemoryStore;
  let testDir: string;

  beforeEach(async () => {
    // Create temp directory
    testDir = join(tmpdir(), `workmate-test-${Date.now()}`);
    mkdirSync(testDir, { recursive: true });

    // Create store
    store = await createMemoryStore({
      dbPath: join(testDir, "test.db"),
      autosave: false,
    });
  });

  afterEach(() => {
    store.close();
    // Cleanup
    if (existsSync(testDir)) {
      rmSync(testDir, { recursive: true, force: true });
    }
  });

  describe("initialization", () => {
    test("should initialize successfully", () => {
      const stats = store.getStats();
      expect(stats.conversations).toBe(0);
      expect(stats.messages).toBe(0);
      expect(stats.settings).toBe(0);
    });

    test("should create database file", () => {
      store.save();
      expect(existsSync(join(testDir, "test.db"))).toBe(true);
    });
  });

  describe("conversations", () => {
    test("should create a conversation", () => {
      const conversation: Conversation = {
        id: generateId("conv"),
        title: "Test Conversation",
        model: "claude-sonnet-4-20250514",
        createdAt: Date.now(),
        updatedAt: Date.now(),
        messages: [],
      };

      store.createConversation(conversation);

      const stats = store.getStats();
      expect(stats.conversations).toBe(1);

      const retrieved = store.getConversation(conversation.id);
      expect(retrieved).not.toBeNull();
      expect(retrieved?.title).toBe("Test Conversation");
      expect(retrieved?.model).toBe("claude-sonnet-4-20250514");
    });

    test("should create conversation with messages", () => {
      const message: ChatMessage = {
        id: generateId("msg"),
        role: "user",
        content: "Hello, world!",
        timestamp: Date.now(),
      };

      const conversation: Conversation = {
        id: generateId("conv"),
        title: "Test",
        model: "claude-sonnet-4-20250514",
        createdAt: Date.now(),
        updatedAt: Date.now(),
        messages: [message],
      };

      store.createConversation(conversation);

      const retrieved = store.getConversation(conversation.id);
      expect(retrieved?.messages).toHaveLength(1);
      expect(retrieved?.messages[0].content).toBe("Hello, world!");
    });

    test("should update conversation", () => {
      const conversation: Conversation = {
        id: generateId("conv"),
        title: "Original Title",
        model: "claude-sonnet-4-20250514",
        createdAt: Date.now(),
        updatedAt: Date.now(),
        messages: [],
      };

      store.createConversation(conversation);
      store.updateConversation(conversation.id, { title: "Updated Title" });

      const retrieved = store.getConversation(conversation.id);
      expect(retrieved?.title).toBe("Updated Title");
    });

    test("should delete conversation", () => {
      const conversation: Conversation = {
        id: generateId("conv"),
        title: "To Delete",
        model: "claude-sonnet-4-20250514",
        createdAt: Date.now(),
        updatedAt: Date.now(),
        messages: [],
      };

      store.createConversation(conversation);
      expect(store.getStats().conversations).toBe(1);

      store.deleteConversation(conversation.id);
      expect(store.getStats().conversations).toBe(0);

      const retrieved = store.getConversation(conversation.id);
      expect(retrieved).toBeNull();
    });

    test("should list conversations", () => {
      for (let i = 0; i < 5; i++) {
        const conversation: Conversation = {
          id: generateId("conv"),
          title: `Conversation ${i}`,
          model: "claude-sonnet-4-20250514",
          createdAt: Date.now() + i,
          updatedAt: Date.now() + i,
          messages: [],
        };
        store.createConversation(conversation);
      }

      const list = store.listConversations(3);
      expect(list).toHaveLength(3);

      // Should be sorted by updatedAt DESC
      expect(list[0].title).toBe("Conversation 4");
    });

    test("should search conversations", () => {
      const conversation1: Conversation = {
        id: generateId("conv"),
        title: "JavaScript Discussion",
        model: "claude-sonnet-4-20250514",
        createdAt: Date.now(),
        updatedAt: Date.now(),
        messages: [],
      };

      const conversation2: Conversation = {
        id: generateId("conv"),
        title: "Python Tutorial",
        model: "claude-sonnet-4-20250514",
        createdAt: Date.now(),
        updatedAt: Date.now(),
        messages: [],
      };

      store.createConversation(conversation1);
      store.createConversation(conversation2);

      const results = store.searchConversations("JavaScript");
      expect(results).toHaveLength(1);
      expect(results[0].title).toBe("JavaScript Discussion");
    });
  });

  describe("messages", () => {
    let conversationId: string;

    beforeEach(() => {
      conversationId = generateId("conv");
      const conversation: Conversation = {
        id: conversationId,
        title: "Test",
        model: "claude-sonnet-4-20250514",
        createdAt: Date.now(),
        updatedAt: Date.now(),
        messages: [],
      };
      store.createConversation(conversation);
    });

    test("should add message", () => {
      const message: ChatMessage = {
        id: generateId("msg"),
        role: "user",
        content: "Hello!",
        timestamp: Date.now(),
      };

      store.addMessage(conversationId, message);

      const messages = store.getMessages(conversationId);
      expect(messages).toHaveLength(1);
      expect(messages[0].content).toBe("Hello!");
    });

    test("should update message", () => {
      const message: ChatMessage = {
        id: generateId("msg"),
        role: "assistant",
        content: "Original",
        timestamp: Date.now(),
      };

      store.addMessage(conversationId, message);
      store.updateMessage(message.id, "Updated");

      const messages = store.getMessages(conversationId);
      expect(messages[0].content).toBe("Updated");
    });

    test("should delete message", () => {
      const message: ChatMessage = {
        id: generateId("msg"),
        role: "user",
        content: "To delete",
        timestamp: Date.now(),
      };

      store.addMessage(conversationId, message);
      expect(store.getMessages(conversationId)).toHaveLength(1);

      store.deleteMessage(message.id);
      expect(store.getMessages(conversationId)).toHaveLength(0);
    });

    test("should clear all messages", () => {
      for (let i = 0; i < 3; i++) {
        const message: ChatMessage = {
          id: generateId("msg"),
          role: i % 2 === 0 ? "user" : "assistant",
          content: `Message ${i}`,
          timestamp: Date.now(),
        };
        store.addMessage(conversationId, message);
      }

      expect(store.getMessages(conversationId)).toHaveLength(3);

      store.clearMessages(conversationId);
      expect(store.getMessages(conversationId)).toHaveLength(0);
    });
  });

  describe("settings", () => {
    test("should save and retrieve setting", () => {
      store.setSetting("test_key", { foo: "bar" });

      const value = store.getSetting<{ foo: string }>("test_key");
      expect(value).not.toBeNull();
      expect(value?.foo).toBe("bar");
    });

    test("should return null for non-existent setting", () => {
      const value = store.getSetting("non_existent");
      expect(value).toBeNull();
    });

    test("should delete setting", () => {
      store.setSetting("to_delete", "value");
      expect(store.getSetting("to_delete")).toBe("value");

      store.deleteSetting("to_delete");
      expect(store.getSetting("to_delete")).toBeNull();
    });

    test("should get all settings", () => {
      store.setSetting("key1", "value1");
      store.setSetting("key2", { nested: "value2" });

      const all = store.getAllSettings();
      expect(all["key1"]).toBe("value1");
      expect((all["key2"] as { nested: string }).nested).toBe("value2");
    });

    test("should handle app settings", () => {
      const appSettings = {
        providers: [
          {
            id: "provider1",
            name: "Anthropic",
            apiKey: "sk-test",
            baseUrl: "https://api.anthropic.com",
            isActive: true,
          },
        ],
        model: "claude-sonnet-4-20250514",
        useCustomModel: false,
        customModels: [],
        theme: "dark" as const,
        language: "en",
        permissions: "ask" as const,
      };

      store.saveAppSettings(appSettings);

      const loaded = store.loadAppSettings();
      expect(loaded).not.toBeNull();
      expect(loaded?.model).toBe("claude-sonnet-4-20250514");
      expect(loaded?.theme).toBe("dark");
    });
  });

  describe("project context", () => {
    test("should save and retrieve project context", () => {
      const projectPath = "/home/user/project";
      const context = "This is a Node.js project using TypeScript";

      store.saveProjectContext(projectPath, context);

      const retrieved = store.getProjectContext(projectPath);
      expect(retrieved).toBe(context);
    });

    test("should return null for non-existent project", () => {
      const retrieved = store.getProjectContext("/non/existent/path");
      expect(retrieved).toBeNull();
    });
  });

  describe("persistence", () => {
    test("should persist data after close and reopen", async () => {
      const dbPath = join(testDir, "persist-test.db");

      // Create and populate
      const store1 = await createMemoryStore({
        dbPath,
        autosave: false,
      });

      const conversation: Conversation = {
        id: generateId("conv"),
        title: "Persistent",
        model: "claude-sonnet-4-20250514",
        createdAt: Date.now(),
        updatedAt: Date.now(),
        messages: [],
      };

      store1.createConversation(conversation);
      store1.save();
      store1.close();

      // Reopen and verify
      const store2 = await createMemoryStore({
        dbPath,
        autosave: false,
      });

      const retrieved = store2.getConversation(conversation.id);
      expect(retrieved).not.toBeNull();
      expect(retrieved?.title).toBe("Persistent");

      store2.close();
    });
  });
});
