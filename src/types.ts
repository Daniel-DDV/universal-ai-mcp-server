import { ChatCompletionMessageParam } from "openai/resources/chat/completions.js";
import { Stream } from "openai/streaming.js";

// Model type definitions
export type ModelType = "chat" | "reasoning";
export type ReasoningEffort = "minimal" | "low" | "medium" | "high";
export type Verbosity = "low" | "medium" | "high";
export type AnalysisDepth = "quick" | "standard" | "deep" | "exhaustive";

// Model configurations
export interface ModelConfig {
  name: string;
  deployment: string;
  type: ModelType;
  contextWindow: number;
  supportedParams: string[];
  defaultParams: Record<string, any>;
  description: string;
  bestFor: string[];
}

export const MODEL_CONFIGS: Record<string, ModelConfig> = {
  "gpt-5-chat": {
    name: "gpt-5-chat",
    deployment: "gpt-5-chat",
    type: "chat",
    contextWindow: 128000,
    supportedParams: [
      "temperature", "top_p", "presence_penalty", "frequency_penalty",
      "max_completion_tokens", "stream", "response_format", "seed"
    ],
    defaultParams: {
      temperature: 0.7,
      top_p: 1.0,
      presence_penalty: 0,
      frequency_penalty: 0
    },
    description: "Fast multimodal chat model optimized for conversations",
    bestFor: ["conversations", "creative-writing", "quick-responses", "brainstorming"]
  },
  "gpt-5": {
    name: "gpt-5",
    deployment: "gpt-5",
    type: "reasoning",
    contextWindow: 272000,
    supportedParams: [
      "reasoning_effort", "verbosity", "max_completion_tokens"
    ],
    defaultParams: {
      reasoning_effort: "medium",
      verbosity: "medium"
    },
    description: "Advanced reasoning model for complex analysis and code generation",
    bestFor: ["complex-analysis", "code-generation", "mathematical-proofs", "debugging"]
  }
};

// Provider type
export type ProviderType = "azure" | "openai";

// Client options
export interface GPT5ClientOptions {
  provider: ProviderType;
  // Azure-specific options
  azureApiKey?: string;
  azureEndpoint?: string;
  azureApiVersion?: string;
  azureDeployments?: {
    gpt5: string;
    gpt5Chat: string;
  };
  // OpenAI-specific options
  openaiApiKey?: string;
  openaiBaseUrl?: string;
  openaiOrgId?: string;
  openaiModels?: {
    gpt5: string;
    gpt5Chat: string;
  };
  // Common options
  maxCompletionTokens?: number;
  enableStreaming?: boolean;
  enableModelRouting?: boolean;
  defaultChatModel?: string;
  defaultReasoningModel?: string;
}

// Base request interfaces
export interface BaseRequest {
  model?: string;
  maxTokens?: number;
  systemPrompt?: string;
  stream?: boolean;
}

// Chat-specific request (GPT-5-chat)
export interface ChatRequest extends BaseRequest {
  message: string;
  temperature?: number;
  topP?: number;
  presencePenalty?: number;
  frequencyPenalty?: number;
  responseFormat?: "text" | "json_object";
  seed?: number;
}

// Reasoning-specific request (GPT-5)
export interface ReasoningRequest extends BaseRequest {
  query: string;
  reasoningEffort?: ReasoningEffort;
  verbosity?: Verbosity;
  context?: string;
}

// Smart routing request
export interface SmartRequest extends BaseRequest {
  message: string;
  autoRoute?: boolean;
  preferredModel?: string;
  temperature?: number;
  reasoningEffort?: ReasoningEffort;
  forceModel?: string;
}

// Specialized requests for different use cases
export interface CodeRequest {
  code: string;
  language?: string;
  task: "review" | "optimize" | "debug" | "explain" | "refactor" | "test" | "document";
  context?: string;
  model?: string;
  temperature?: number;
  reasoningEffort?: ReasoningEffort;
  maxTokens?: number;
}

export interface DesignRequest {
  brief: string;
  type: "ui" | "ux" | "architecture" | "database" | "api" | "system";
  constraints?: string[];
  examples?: string[];
  outputFormat?: "markdown" | "json" | "yaml";
  depth?: AnalysisDepth;
}

export interface TextGenerationRequest {
  prompt: string;
  type: "creative" | "technical" | "business" | "academic" | "marketing";
  style?: string;
  tone?: string;
  length?: "short" | "medium" | "long" | "custom";
  maxTokens?: number;
  temperature?: number;
  examples?: string[];
}

// Conversation management
export interface ConversationSession {
  id: string;
  messages: ChatCompletionMessageParam[];
  model: string;
  createdAt: Date;
  lastUsed: Date;
  metadata?: Record<string, any>;
}

export interface ConversationRequest extends BaseRequest {
  sessionId?: string;
  message: string;
  resetSession?: boolean;
  model?: string;
  temperature?: number;
  reasoningEffort?: ReasoningEffort;
}

// Response types
export interface ChatResponse {
  content: string;
  model: string;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  sessionId?: string;
  stream?: Stream<any>;
}

export interface ModelSelectionResult {
  selectedModel: string;
  reason: string;
  confidence: number;
}

// Tool-specific types
export interface ChainOfThoughtRequest {
  problem: string;
  requirements?: string[];
  examples?: string[];
  outputFormat?: "structured" | "narrative" | "steps";
  model?: string;
  reasoningEffort?: ReasoningEffort;
}

export interface MultiAgentRequest {
  task: string;
  agents: Array<{
    role: string;
    expertise: string;
    model?: string;
  }>;
  rounds?: number;
  synthesizeResults?: boolean;
}

// Streaming support
export interface StreamOptions {
  onToken?: (token: string) => void;
  onComplete?: (fullResponse: string) => void;
  onError?: (error: Error) => void;
}

// Error handling
export interface GPT5Error extends Error {
  code?: string;
  statusCode?: number;
  model?: string;
  details?: any;
}