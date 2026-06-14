import { useState, useRef, useEffect, useCallback } from "react";
import { Send, PanelRightClose, PanelRight, User, Bot, Loader2, AlertCircle, Settings } from "lucide-react";
import { useSettings, type Conversation, type ChatMessage } from "../contexts/SettingsContext";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";

// Message type (local UI state)
interface Message {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: number;
  isStreaming?: boolean;
  error?: string;
}

interface MainContentProps {
  onTogglePanel: () => void;
  onOpenSettings: () => void;
}

export function MainContent({ onTogglePanel, onOpenSettings }: MainContentProps) {
  const { settings, getActiveProvider, parseModelRef, currentConversationId, setCurrentConversationId, isNewChat, setIsNewChat } = useSettings();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPanel, setShowPanel] = useState(true);
  const [isLoaded, setIsLoaded] = useState(false);
  const [messageQueue, setMessageQueue] = useState<string[]>([]);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Load conversation when currentConversationId changes
  useEffect(() => {
    const loadConversation = async () => {
      // Clear messages first
      setMessages([]);

      // Ensure memory store is initialized
      await window.electronAPI.memory.initialize();

      // If user explicitly wants a new chat, show empty state
      if (isNewChat) {
        setIsLoaded(true);
        return;
      }

      if (currentConversationId) {
        try {
          // Load messages for this conversation
          const savedMessages = await window.electronAPI.memory.getMessages(currentConversationId);
          if (savedMessages && savedMessages.length > 0) {
            setMessages(savedMessages.map((msg: ChatMessage) => ({
              id: msg.id,
              role: msg.role,
              content: msg.content,
              timestamp: msg.timestamp,
              isStreaming: false,
            })));
          }
        } catch (e) {
          console.error("Failed to load conversation:", e);
        }
      } else {
        // No current conversation - try to load the most recent one
        try {
          const conversations = await window.electronAPI.memory.listConversations(1, 0);
          if (conversations && conversations.length > 0) {
            const recentConv = conversations[0];
            setCurrentConversationId(recentConv.id);

            const savedMessages = await window.electronAPI.memory.getMessages(recentConv.id);
            if (savedMessages && savedMessages.length > 0) {
              setMessages(savedMessages.map((msg: ChatMessage) => ({
                id: msg.id,
                role: msg.role,
                content: msg.content,
                timestamp: msg.timestamp,
                isStreaming: false,
              })));
            }
          }
        } catch (e) {
          console.error("Failed to load recent conversation:", e);
        }
      }

      setIsLoaded(true);
    };

    loadConversation();
  }, [currentConversationId, setCurrentConversationId, isNewChat]);

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Focus input on mount
  useEffect(() => {
    if (isLoaded) {
      inputRef.current?.focus();
    }
  }, [isLoaded]);

  // Generate unique ID
  const generateId = () => `msg-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

  // Create a new conversation if needed
  const ensureConversation = useCallback(async (): Promise<string> => {
    if (currentConversationId) {
      return currentConversationId;
    }

    // Create a new conversation
    const { modelId } = parseModelRef(settings.model);
    const conversation = await window.electronAPI.memory.createConversation(
      "New Conversation",
      modelId
    );

    setCurrentConversationId(conversation.id);
    return conversation.id;
  }, [currentConversationId, settings.model, parseModelRef, setCurrentConversationId]);

  // Save message to memory
  const saveMessage = useCallback(async (conversationId: string, message: Omit<Message, "isStreaming" | "error">) => {
    try {
      await window.electronAPI.memory.addMessage(conversationId, {
        role: message.role,
        content: message.content,
      });
    } catch (e) {
      console.error("Failed to save message:", e);
    }
  }, []);

  // Update conversation title based on first user message
  const updateConversationTitle = useCallback(async (conversationId: string, firstMessage: string) => {
    try {
      // Generate a title from the first message (max 50 chars)
      const title = firstMessage.length > 50
        ? firstMessage.substring(0, 47) + "..."
        : firstMessage;
      await window.electronAPI.memory.updateConversation(conversationId, { title });
    } catch (e) {
      console.error("Failed to update conversation title:", e);
    }
  }, []);

  // Send message to Claude API
  const sendMessage = useCallback(async (content: string) => {
    // Reset new chat flag when user starts typing
    if (isNewChat) {
      setIsNewChat(false);
    }

    // Get the provider for the current model
    const { providerId, modelId } = parseModelRef(settings.model);
    const provider = settings.providers.find((p) => p.id === providerId);

    if (!provider) {
      setError(`Provider "${providerId}" not found. Please check your settings.`);
      return;
    }

    if (!provider.apiKey) {
      setError(`API key is required for ${provider.name}. Please configure it in Settings.`);
      onOpenSettings();
      return;
    }

    if (!provider.baseUrl && provider.id !== "anthropic") {
      setError(`Base URL is required for ${provider.name}. Please configure it in Settings.`);
      onOpenSettings();
      return;
    }

    setError(null);
    setIsLoading(true);
    setIsStreaming(true);

    // Ensure we have a conversation
    let conversationId = currentConversationId;
    try {
      conversationId = await ensureConversation();
    } catch (e) {
      console.error("Failed to ensure conversation:", e);
      setError("Failed to create conversation");
      setIsLoading(false);
      setIsStreaming(false);
      return;
    }

    // Add user message
    const userMessage: Message = {
      id: generateId(),
      role: "user",
      content,
      timestamp: Date.now(),
    };
    setMessages((prev) => [...prev, userMessage]);

    // Save user message to memory
    saveMessage(conversationId, userMessage).catch(console.error);

    // Update conversation title if this is the first message
    if (messages.length === 0) {
      updateConversationTitle(conversationId, content).catch(console.error);
    }

    // Create placeholder for assistant message
    const assistantId = generateId();
    const assistantPlaceholder: Message = {
      id: assistantId,
      role: "assistant",
      content: "",
      timestamp: Date.now(),
      isStreaming: true,
    };
    setMessages((prev) => [...prev, assistantPlaceholder]);

    let fullContent = "";

    try {
      // Build config
      const config = {
        apiKey: provider.apiKey,
        baseUrl: provider.baseUrl || undefined,
        defaultModel: modelId,
        api: provider.api,  // Pass API type (anthropic-messages or openai-completions)
      };

      console.log("[MainContent] Sending message with config:", {
        providerId: provider.id,
        providerName: provider.name,
        baseUrl: config.baseUrl || "default",
        model: modelId,
        api: provider.api,
        apiKeyPrefix: provider.apiKey.substring(0, 10) + "...",
      });

      const agentConfig = {
        model: modelId,
        maxTokens: 4096,
      };

      // Build history from current messages (excluding the placeholder we just added)
      const historyForApi = messages.map((msg) => ({
        id: msg.id,
        role: msg.role,
        content: msg.content,
        timestamp: msg.timestamp,
      }));

      // Tool call context for tool execution
      const toolCallContext = {
        cwd: "e:\\projects\\workmate",  // Default working directory
        permissionMode: settings.permissions as "ask" | "allow-read" | "allow-all",
        timeout: 120000,
      };

      console.log("[MainContent] Tool context:", toolCallContext);

      await window.electronAPI.claude.sendMessageWithHistory(
        provider.id,
        config,
        content,
        historyForApi,
        agentConfig,
        (event) => {
          if (event.type === "content_block_delta" && event.content) {
            fullContent += event.content;
            setMessages((prev) =>
              prev.map((msg) =>
                msg.id === assistantId
                  ? { ...msg, content: fullContent }
                  : msg
              )
            );
          }

          if (event.type === "message_stop") {
            setIsStreaming(false);
            setMessages((prev) =>
              prev.map((msg) =>
                msg.id === assistantId
                  ? { ...msg, isStreaming: false }
                  : msg
              )
            );
          }

          if (event.type === "error") {
            setIsStreaming(false);
            setError(event.error || "Stream error");
            setMessages((prev) =>
              prev.map((msg) =>
                msg.id === assistantId
                  ? { ...msg, isStreaming: false, error: event.error }
                  : msg
              )
            );
          }

          // Log tool use events
          if (event.type === "tool_use") {
            console.log("[MainContent] Tool use:", event.toolCall);
          }

          if (event.type === "tool_result") {
            console.log("[MainContent] Tool result:", event.toolResult);
          }
        },
        undefined,  // tools - use all registered tools
        toolCallContext
      );

      // Save assistant message to memory after streaming completes
      if (fullContent && conversationId) {
        await saveMessage(conversationId, {
          id: assistantId,
          role: "assistant",
          content: fullContent,
          timestamp: Date.now(),
        });
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      setError(errorMessage);
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === assistantId
            ? { ...msg, isStreaming: false, error: errorMessage }
            : msg
        )
      );
    } finally {
      setIsLoading(false);
      setIsStreaming(false);
    }
  }, [settings, parseModelRef, onOpenSettings, currentConversationId, ensureConversation, saveMessage, updateConversationTitle, messages.length, isNewChat, setIsNewChat]);

  // Handle form submit
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedInput = input.trim();
    if (!trimmedInput || !isConfigured) return;

    if (isLoading) {
      // Add to queue if currently loading
      setMessageQueue((prev) => [...prev, trimmedInput]);
      setInput("");
    } else {
      sendMessage(trimmedInput);
      setInput("");
    }
  };

  // Process message queue after current message completes
  useEffect(() => {
    if (!isLoading && messageQueue.length > 0) {
      const nextMessage = messageQueue[0];
      setMessageQueue((prev) => prev.slice(1));
      sendMessage(nextMessage);
    }
  }, [isLoading, messageQueue, sendMessage]);

  // Handle keyboard shortcuts
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  // Check if API is configured
  const { providerId } = parseModelRef(settings.model);
  const activeProvider = settings.providers.find((p) => p.id === providerId);
  const isConfigured = activeProvider?.apiKey && activeProvider.apiKey.length > 0;

  // Get display name for current model
  const getModelDisplayName = () => {
    const { providerId, modelId } = parseModelRef(settings.model);
    const provider = settings.providers.find((p) => p.id === providerId);
    const model = provider?.models.find((m) => m.id === modelId);
    if (model) {
      return `${provider?.name} / ${model.name}`;
    }
    return `${provider?.name} / ${modelId}`;
  };

  return (
    <main className="flex flex-1 flex-col bg-bg-primary">
      {/* Header */}
      <header className="flex h-14 items-center justify-between border-b border-border px-4">
        <div className="text-sm font-medium text-text-secondary">
          {getModelDisplayName()}
        </div>
        <button
          onClick={() => {
            setShowPanel(!showPanel);
            onTogglePanel();
          }}
          className="rounded-lg p-2 text-text-tertiary transition-colors hover:bg-gray-100 hover:text-text-primary"
        >
          {showPanel ? (
            <PanelRightClose className="h-5 w-5" />
          ) : (
            <PanelRight className="h-5 w-5" />
          )}
        </button>
      </header>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto px-4 py-6">
        <div className="mx-auto max-w-3xl space-y-6">
          {/* Empty State */}
          {messages.length === 0 && (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-black">
                <span className="text-2xl font-bold text-white">W</span>
              </div>
              <h2 className="mb-2 text-xl font-semibold text-text-primary">
                Welcome to Workmate
              </h2>
              <p className="mb-6 max-w-md text-text-secondary">
                Your AI-powered coding assistant. Start a conversation to get help with
                code, debugging, and more.
              </p>
              {!isConfigured && (
                <button
                  onClick={onOpenSettings}
                  className="flex items-center gap-2 rounded-lg bg-black px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-gray-800"
                >
                  <Settings className="h-4 w-4" />
                  Configure API Key
                </button>
              )}
            </div>
          )}

          {/* Messages */}
          {messages.map((message) => (
            <div key={message.id} className="flex gap-3">
              {/* Avatar */}
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                  message.role === "user" ? "bg-gray-200" : "bg-black"
                }`}
              >
                {message.role === "user" ? (
                  <User className="h-4 w-4 text-text-primary" />
                ) : (
                  <Bot className="h-4 w-4 text-white" />
                )}
              </div>

              {/* Content */}
              <div className="min-w-0 flex-1">
                <div className="mb-1 text-xs font-medium text-text-tertiary">
                  {message.role === "user" ? "You" : "Workmate"}
                  {message.isStreaming && (
                    <Loader2 className="ml-2 inline h-3 w-3 animate-spin" />
                  )}
                </div>

                {message.error ? (
                  <div className="flex items-start gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-600">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{message.error}</span>
                  </div>
                ) : (
                  <div className="prose prose-sm max-w-none dark:prose-invert text-text-primary">
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      rehypePlugins={[rehypeHighlight]}
                      components={{
                        pre: ({ children }) => (
                          <pre className="overflow-x-auto rounded-lg bg-gray-900 p-4 text-sm text-gray-100">
                            {children}
                          </pre>
                        ),
                        code: ({ className, children, ...props }) => {
                          const isInline = !className;
                          if (isInline) {
                            return (
                              <code className="rounded bg-gray-100 px-1.5 py-0.5 text-sm font-mono text-pink-600" {...props}>
                                {children}
                              </code>
                            );
                          }
                          return (
                            <code className={className} {...props}>
                              {children}
                            </code>
                          );
                        },
                        a: ({ href, children }) => (
                          <a href={href} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">
                            {children}
                          </a>
                        ),
                        table: ({ children }) => (
                          <div className="overflow-x-auto">
                            <table className="min-w-full border-collapse border border-gray-300">
                              {children}
                            </table>
                          </div>
                        ),
                        th: ({ children }) => (
                          <th className="border border-gray-300 bg-gray-100 px-3 py-2 text-left font-semibold">
                            {children}
                          </th>
                        ),
                        td: ({ children }) => (
                          <td className="border border-gray-300 px-3 py-2">
                            {children}
                          </td>
                        ),
                      }}
                    >
                      {message.content}
                    </ReactMarkdown>
                  </div>
                )}
              </div>
            </div>
          ))}

          {/* Error Message */}
          {error && !messages.some((m) => m.error) && (
            <div className="flex items-center justify-center gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-600">
              <AlertCircle className="h-4 w-4" />
              <span>{error}</span>
            </div>
          )}

          {/* Scroll anchor */}
          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Input Area */}
      <div className="border-t border-border p-4">
        <div className="mx-auto max-w-3xl">
          <form onSubmit={handleSubmit}>
            <div className="flex items-end gap-2 rounded-2xl border border-border bg-gray-50 p-3">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={isConfigured ? "Ask anything..." : "Configure API key to start..."}
                rows={1}
                disabled={!isConfigured}
                className="min-h-[24px] max-h-[200px] flex-1 resize-none bg-transparent text-sm outline-none placeholder:text-text-tertiary disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={!input.trim() || !isConfigured}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-black text-white transition-colors hover:bg-gray-800 disabled:opacity-50"
              >
                {isLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </button>
            </div>
          </form>
          <div className="mt-2 text-center text-xs text-text-tertiary">
            {messageQueue.length > 0 ? (
              <span className="text-blue-600">{messageQueue.length} message(s) queued</span>
            ) : (
              "Press Enter to send, Shift+Enter for new line"
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
