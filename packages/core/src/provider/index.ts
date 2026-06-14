/**
 * Provider System - LLM Provider abstraction for Workmate
 *
 * Reference: OpenClaw's provider plugin architecture
 * @see E:\projects\openclaw\openclaw-main\docs\plugins\sdk-provider-plugins.md
 */

// ============================================================================
// Types
// ============================================================================

/**
 * Provider API type - determines the request/response format
 */
export type ProviderAPI = "anthropic-messages" | "openai-completions";

/**
 * Provider authentication method
 */
export interface ProviderAuth {
  methodId: string;
  label: string;
  hint?: string;
  optionKey: string;
  flagName: string;
  envVar: string;
  promptMessage: string;
  defaultModel?: string;
}

/**
 * Model definition in provider catalog
 */
export interface ProviderModel {
  id: string;
  name: string;
  description?: string;
  reasoning?: boolean;
  input: ("text" | "image")[];
  cost?: {
    input: number;
    output: number;
    cacheRead?: number;
    cacheWrite?: number;
  };
  contextWindow: number;
  maxTokens: number;
}

/**
 * Provider configuration
 */
export interface ProviderConfig {
  id: string;
  label: string;
  docsPath?: string;
  envVars?: string[];

  // API configuration
  api: ProviderAPI;
  baseUrl: string;

  // Authentication
  auth: ProviderAuth[];

  // Model catalog
  models: ProviderModel[];

  // Default model for this provider
  defaultModel?: string;
}

/**
 * Resolved provider for runtime use
 */
export interface ResolvedProvider {
  id: string;
  api: ProviderAPI;
  baseUrl: string;
  apiKey: string;
  model: string;
  models: ProviderModel[];
}

// ============================================================================
// Built-in Providers
// ============================================================================

/**
 * Anthropic Claude Provider
 */
export const ANTHROPIC_PROVIDER: ProviderConfig = {
  id: "anthropic",
  label: "Anthropic",
  docsPath: "/providers/anthropic",
  envVars: ["ANTHROPIC_API_KEY"],
  api: "anthropic-messages",
  baseUrl: "https://api.anthropic.com",
  auth: [
    {
      methodId: "api-key",
      label: "Anthropic API Key",
      hint: "API key from console.anthropic.com",
      optionKey: "anthropicApiKey",
      flagName: "--anthropic-api-key",
      envVar: "ANTHROPIC_API_KEY",
      promptMessage: "Enter your Anthropic API key",
      defaultModel: "claude-sonnet-4-20250514",
    },
  ],
  models: [
    {
      id: "claude-opus-4-20250514",
      name: "Claude Opus 4",
      description: "Most capable, best for complex tasks",
      reasoning: true,
      input: ["text", "image"],
      cost: { input: 15, output: 75, cacheRead: 1.5, cacheWrite: 18.75 },
      contextWindow: 200000,
      maxTokens: 32000,
    },
    {
      id: "claude-sonnet-4-20250514",
      name: "Claude Sonnet 4",
      description: "Balanced performance and speed",
      reasoning: true,
      input: ["text", "image"],
      cost: { input: 3, output: 15, cacheRead: 0.3, cacheWrite: 3.75 },
      contextWindow: 200000,
      maxTokens: 16000,
    },
    {
      id: "claude-haiku-4-20250514",
      name: "Claude Haiku 4",
      description: "Fast and efficient for simple tasks",
      reasoning: true,
      input: ["text", "image"],
      cost: { input: 0.8, output: 4, cacheRead: 0.08, cacheWrite: 1 },
      contextWindow: 200000,
      maxTokens: 16000,
    },
    {
      id: "claude-3-5-sonnet-20241022",
      name: "Claude 3.5 Sonnet",
      description: "Legacy - Balanced",
      reasoning: false,
      input: ["text", "image"],
      cost: { input: 3, output: 15, cacheRead: 0.3, cacheWrite: 3.75 },
      contextWindow: 200000,
      maxTokens: 8192,
    },
    {
      id: "claude-3-5-haiku-20241022",
      name: "Claude 3.5 Haiku",
      description: "Legacy - Fast",
      reasoning: false,
      input: ["text"],
      cost: { input: 0.8, output: 4, cacheRead: 0.08, cacheWrite: 1 },
      contextWindow: 200000,
      maxTokens: 8192,
    },
  ],
  defaultModel: "claude-sonnet-4-20250514",
};

/**
 * OpenAI Compatible Provider (can be customized with custom base URL)
 */
export const OPENAI_COMPAT_PROVIDER: ProviderConfig = {
  id: "openai-compatible",
  label: "OpenAI Compatible",
  docsPath: "/providers/openai",
  envVars: ["OPENAI_API_KEY"],
  api: "openai-completions",
  baseUrl: "https://api.openai.com/v1",
  auth: [
    {
      methodId: "api-key",
      label: "API Key",
      hint: "API key for OpenAI-compatible service",
      optionKey: "openaiApiKey",
      flagName: "--openai-api-key",
      envVar: "OPENAI_API_KEY",
      promptMessage: "Enter your API key",
    },
  ],
  models: [
    {
      id: "gpt-4o",
      name: "GPT-4o",
      description: "OpenAI's most advanced model",
      reasoning: false,
      input: ["text", "image"],
      cost: { input: 2.5, output: 10 },
      contextWindow: 128000,
      maxTokens: 16384,
    },
    {
      id: "gpt-4-turbo",
      name: "GPT-4 Turbo",
      description: "Previous flagship model",
      reasoning: false,
      input: ["text", "image"],
      cost: { input: 10, output: 30 },
      contextWindow: 128000,
      maxTokens: 4096,
    },
  ],
  defaultModel: "gpt-4o",
};

/**
 * All built-in providers
 */
export const BUILTIN_PROVIDERS: ProviderConfig[] = [
  ANTHROPIC_PROVIDER,
  OPENAI_COMPAT_PROVIDER,
];

// ============================================================================
// Provider Registry
// ============================================================================

/**
 * Provider Registry - manages available providers
 */
export class ProviderRegistry {
  private providers: Map<string, ProviderConfig> = new Map();

  constructor() {
    // Register built-in providers
    for (const provider of BUILTIN_PROVIDERS) {
      this.register(provider);
    }
  }

  /**
   * Register a new provider
   */
  register(config: ProviderConfig): void {
    this.providers.set(config.id, config);
  }

  /**
   * Get a provider by ID
   */
  get(id: string): ProviderConfig | undefined {
    return this.providers.get(id);
  }

  /**
   * List all providers
   */
  list(): ProviderConfig[] {
    return Array.from(this.providers.values());
  }

  /**
   * Get provider by model ID
   */
  getProviderForModel(modelId: string): ProviderConfig | undefined {
    for (const provider of this.providers.values()) {
      if (provider.models.some((m) => m.id === modelId)) {
        return provider;
      }
    }
    return undefined;
  }

  /**
   * Get model info from provider
   */
  getModel(providerId: string, modelId: string): ProviderModel | undefined {
    const provider = this.providers.get(providerId);
    return provider?.models.find((m) => m.id === modelId);
  }
}

// ============================================================================
// Factory
// ============================================================================

/**
 * Create a provider registry instance
 */
export function createProviderRegistry(): ProviderRegistry {
  return new ProviderRegistry();
}

// ============================================================================
// Singleton instance
// ============================================================================

export const providerRegistry = createProviderRegistry();
