import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from "react";

// ============================================================================
// Types
// ============================================================================

/**
 * Conversation type - matches preload types
 */
export interface Conversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
  model: string;
  systemPrompt?: string;
}

/**
 * Chat message type
 */
export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: number;
  isStreaming?: boolean;
}

/**
 * Provider configuration - matches OpenClaw's models.providers structure
 */
export interface ProviderConfig {
  id: string;
  name: string;
  baseUrl: string;
  apiKey: string;
  api: "anthropic-messages" | "openai-completions";
  isActive: boolean;
  models: ProviderModel[];
}

/**
 * Model definition
 */
export interface ProviderModel {
  id: string;
  name: string;
  description?: string;
  contextWindow?: number;
  maxTokens?: number;
}

/**
 * Custom model added by user
 */
export interface CustomModel {
  id: string;
  name: string;
  providerId: string;  // Which provider to use for this model
}

/**
 * App settings
 */
export interface AppSettings {
  // Providers configuration
  providers: ProviderConfig[];

  // Selected model in "provider/model" format (e.g., "anthropic/claude-sonnet-4-20250514")
  model: string;

  // Custom models added by user
  customModels: CustomModel[];

  // UI settings
  theme: "system" | "light" | "dark";
  language: string;
  permissions: "ask" | "allow-read" | "allow-all";
}

// ============================================================================
// Built-in Providers
// ============================================================================

const BUILTIN_PROVIDERS: ProviderConfig[] = [
  {
    id: "anthropic",
    name: "Anthropic",
    baseUrl: "https://api.anthropic.com",
    apiKey: "",
    api: "anthropic-messages",
    isActive: true,
    models: [
      { id: "claude-opus-4-20250514", name: "Claude Opus 4", description: "Most capable" },
      { id: "claude-sonnet-4-20250514", name: "Claude Sonnet 4", description: "Balanced" },
      { id: "claude-haiku-4-20250514", name: "Claude Haiku 4", description: "Fast" },
      { id: "claude-3-5-sonnet-20241022", name: "Claude 3.5 Sonnet", description: "Legacy" },
    ],
  },
  {
    id: "openai",
    name: "OpenAI",
    baseUrl: "https://api.openai.com/v1",
    apiKey: "",
    api: "openai-completions",
    isActive: false,
    models: [
      { id: "gpt-4o", name: "GPT-4o", description: "Most capable" },
      { id: "gpt-4-turbo", name: "GPT-4 Turbo", description: "Previous flagship" },
      { id: "gpt-3.5-turbo", name: "GPT-3.5 Turbo", description: "Fast and cheap" },
    ],
  },
  {
    id: "deepseek",
    name: "DeepSeek",
    baseUrl: "https://api.deepseek.com/v1",
    apiKey: "",
    api: "openai-completions",
    isActive: false,
    models: [
      { id: "deepseek-chat", name: "DeepSeek Chat", description: "General chat" },
      { id: "deepseek-coder", name: "DeepSeek Coder", description: "Code specialist" },
      { id: "deepseek-reasoner", name: "DeepSeek Reasoner", description: "Reasoning model" },
    ],
  },
  {
    id: "openai-compatible",
    name: "OpenAI Compatible",
    baseUrl: "",
    apiKey: "",
    api: "openai-completions",
    isActive: false,
    models: [],  // User will add custom models
  },
];

// Default settings
const defaultSettings: AppSettings = {
  providers: BUILTIN_PROVIDERS,
  model: "anthropic/claude-sonnet-4-20250514",
  customModels: [],
  theme: "system",
  language: "zh-CN",
  permissions: "ask",
};

// ============================================================================
// Context
// ============================================================================

interface SettingsContextValue {
  settings: AppSettings;
  updateSettings: (updates: Partial<AppSettings>) => void;
  isLoaded: boolean;

  // Conversation state
  currentConversationId: string | null;
  setCurrentConversationId: (id: string | null) => void;
  isNewChat: boolean;
  setIsNewChat: (value: boolean) => void;

  // Provider helpers
  getProvider: (providerId: string) => ProviderConfig | undefined;
  getActiveProvider: () => ProviderConfig | undefined;

  // Model helpers
  parseModelRef: (modelRef: string) => { providerId: string; modelId: string };
  getModelConfig: (modelRef: string) => { provider: ProviderConfig; model: ProviderModel | undefined } | null;
  getAllModels: () => { providerId: string; model: ProviderModel; isCustom: boolean }[];
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

// ============================================================================
// Provider
// ============================================================================

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(defaultSettings);
  const [isLoaded, setIsLoaded] = useState(false);
  const [currentConversationId, setCurrentConversationId] = useState<string | null>(null);
  const [isNewChat, setIsNewChat] = useState(false);

  // Load settings from Memory API on mount
  useEffect(() => {
    const loadSettings = async () => {
      try {
        // First initialize memory store
        await window.electronAPI.memory.initialize();

        // Try to load from Memory API
        const saved = await window.electronAPI.memory.loadAppSettings();
        if (saved) {
          // Merge with defaults to ensure all providers exist and have all fields
          const mergedProviders = defaultSettings.providers.map((defaultProvider) => {
            const savedProvider = saved.providers?.find((p: ProviderConfig) => p.id === defaultProvider.id);
            if (savedProvider) {
              // Merge saved provider with defaults, ensuring api field is preserved
              return {
                ...defaultProvider,
                ...savedProvider,
                models: defaultProvider.models,
                api: savedProvider.api || defaultProvider.api,  // Ensure api field exists
              };
            }
            return defaultProvider;
          });

          // Add any custom providers (ensure they have api field)
          const customProviders = (saved.providers?.filter(
            (p: ProviderConfig) => !defaultSettings.providers.some((dp) => dp.id === p.id)
          ) || []).map((p) => ({
            api: "openai-completions" as const,  // Default for custom providers
            ...p,
          }));

          setSettings({
            ...defaultSettings,
            ...saved,
            providers: [...mergedProviders, ...customProviders],
          });
        } else {
          // Fallback to localStorage for migration
          const localSaved = localStorage.getItem("workmate-settings");
          if (localSaved) {
            const parsed = JSON.parse(localSaved);
            // Ensure providers have api field
            if (parsed.providers) {
              parsed.providers = parsed.providers.map((p: ProviderConfig) => ({
                api: p.id === "anthropic" ? "anthropic-messages" : "openai-completions",
                ...p,
              }));
            }
            setSettings({ ...defaultSettings, ...parsed });
            // Migrate to Memory API
            await window.electronAPI.memory.saveAppSettings({ ...defaultSettings, ...parsed });
          }
        }
      } catch (e) {
        console.error("Failed to load settings from Memory API:", e);
        // Fallback to localStorage
        const localSaved = localStorage.getItem("workmate-settings");
        if (localSaved) {
          try {
            const parsed = JSON.parse(localSaved);
            // Ensure providers have api field
            if (parsed.providers) {
              parsed.providers = parsed.providers.map((p: ProviderConfig) => ({
                api: p.id === "anthropic" ? "anthropic-messages" : "openai-completions",
                ...p,
              }));
            }
            setSettings({ ...defaultSettings, ...parsed });
          } catch {
            console.error("Failed to parse localStorage settings");
          }
        }
      } finally {
        setIsLoaded(true);
      }
    };

    loadSettings();
  }, []);

  // Save settings when changed
  const updateSettings = useCallback(async (updates: Partial<AppSettings>) => {
    setSettings((prev) => {
      const newSettings = { ...prev, ...updates };

      // Save to Memory API (async, don't wait)
      window.electronAPI.memory.saveAppSettings(newSettings).catch((e) => {
        console.error("Failed to save settings:", e);
        // Fallback to localStorage
        localStorage.setItem("workmate-settings", JSON.stringify(newSettings));
      });

      return newSettings;
    });
  }, []);

  // Get provider by ID
  const getProvider = useCallback((providerId: string): ProviderConfig | undefined => {
    return settings.providers.find((p) => p.id === providerId);
  }, [settings.providers]);

  // Get active provider (first one with isActive=true and has apiKey)
  const getActiveProvider = useCallback((): ProviderConfig | undefined => {
    // First, find the provider for the current model
    const { providerId } = parseModelRef(settings.model);
    const provider = settings.providers.find((p) => p.id === providerId);
    if (provider?.apiKey) {
      return provider;
    }

    // Fallback to any provider with apiKey
    return settings.providers.find((p) => p.apiKey);
  }, [settings.model, settings.providers]);

  // Parse model reference (e.g., "anthropic/claude-sonnet-4-20250514")
  const parseModelRef = useCallback((modelRef: string): { providerId: string; modelId: string } => {
    const parts = modelRef.split("/");
    if (parts.length === 2) {
      return { providerId: parts[0], modelId: parts[1] };
    }
    // Legacy format without provider prefix - assume anthropic
    return { providerId: "anthropic", modelId: modelRef };
  }, []);

  // Get model configuration
  const getModelConfig = useCallback((modelRef: string): { provider: ProviderConfig; model: ProviderModel | undefined } | null => {
    const { providerId, modelId } = parseModelRef(modelRef);
    const provider = settings.providers.find((p) => p.id === providerId);

    if (!provider) {
      return null;
    }

    // Check built-in models
    const model = provider.models.find((m) => m.id === modelId);

    // Check custom models
    const customModel = settings.customModels.find((m) => m.id === modelId && m.providerId === providerId);

    return {
      provider,
      model: model || (customModel ? { id: customModel.id, name: customModel.name } : undefined),
    };
  }, [settings.providers, settings.customModels, parseModelRef]);

  // Get all available models
  const getAllModels = useCallback((): { providerId: string; model: ProviderModel; isCustom: boolean }[] => {
    const result: { providerId: string; model: ProviderModel; isCustom: boolean }[] = [];

    // Add built-in models
    for (const provider of settings.providers) {
      for (const model of provider.models) {
        result.push({ providerId: provider.id, model, isCustom: false });
      }
    }

    // Add custom models
    for (const customModel of settings.customModels) {
      result.push({
        providerId: customModel.providerId,
        model: { id: customModel.id, name: customModel.name },
        isCustom: true,
      });
    }

    return result;
  }, [settings.providers, settings.customModels]);

  return (
    <SettingsContext.Provider
      value={{
        settings,
        updateSettings,
        isLoaded,
        currentConversationId,
        setCurrentConversationId,
        isNewChat,
        setIsNewChat,
        getProvider,
        getActiveProvider,
        parseModelRef,
        getModelConfig,
        getAllModels,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
}

// ============================================================================
// Hook
// ============================================================================

export function useSettings() {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error("useSettings must be used within SettingsProvider");
  }
  return context;
}

// Re-export types
export type { ProviderConfig, ProviderModel, CustomModel, AppSettings, Conversation, ChatMessage };
