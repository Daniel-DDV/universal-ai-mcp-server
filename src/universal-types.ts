import { ChatCompletionMessageParam } from "openai/resources/chat/completions.js";
import { Stream } from "openai/streaming.js";

// Re-export types for use in other modules
export { ChatCompletionMessageParam } from "openai/resources/chat/completions.js";
export { Stream } from "openai/streaming.js";

// Provider types for Universal AI Server
export type UniversalProviderType = 
  | "azure" 
  | "openai" 
  | "xai" 
  | "google" 
  | "groq" 
  | "ollama";

export type ProviderAuthType = "apikey" | "bearer" | "oauth" | "none";

export type ModelCapabilityType = 
  | "text" 
  | "image" 
  | "audio" 
  | "code" 
  | "reasoning" 
  | "search" 
  | "multimodal"
  | "function_calling";

export type CostTier = "free" | "low" | "medium" | "high";

export type TaskType = 
  | "chat" 
  | "reasoning" 
  | "code" 
  | "creative" 
  | "analysis" 
  | "multimodal" 
  | "research"
  | "translation"
  | "summarization";

export type Priority = "speed" | "cost" | "quality" | "privacy";

export type PrivacyLevel = "public" | "private" | "local-only";

export type RoutingStrategy = 
  | "intelligent" 
  | "cost-optimized" 
  | "speed-optimized" 
  | "privacy-first"
  | "quality-first";

// Token cost structure
export interface TokenCost {
  input: number;
  output: number;
  currency: "USD";
}

// Performance metrics
export interface PerformanceMetrics {
  avgLatency: number; // seconds
  tokensPerSecond: number;
  firstTokenLatency?: number; // seconds
  reliabilityScore: number; // 0-1
  successRate: number; // 0-1
}

// Benchmark scores
export interface BenchmarkScores {
  mmlu?: number;
  humanEval?: number;
  gpqa?: number;
  humanitysLastExam?: number;
  mathBench?: number;
  customBenchmarks?: Record<string, number>;
}

// Model capability definition
export interface ModelCapability {
  type: ModelCapabilityType;
  level: "basic" | "advanced" | "expert";
  details?: string;
}

// Performance profile for providers
export interface PerformanceProfile {
  avgLatency: number;
  tokensPerSecond: number;
  reliabilityScore: number;
  benchmarkScores: BenchmarkScores;
  uptimePercentage?: number;
}

// Universal model configuration
export interface UniversalModelConfig {
  id: string;
  displayName: string;
  provider: UniversalProviderType;
  deployment?: string; // For Azure deployments
  contextWindow: number;
  maxOutputTokens: number;
  supportedParams: string[];
  defaultParams?: Record<string, any>;
  capabilities: ModelCapability[];
  useCases: TaskType[];
  costPerMillionTokens: TokenCost;
  performanceMetrics: PerformanceMetrics;
  benchmarkScores?: BenchmarkScores;
  description: string;
  bestFor: string[];
  limitations?: string[];
  isMultimodal?: boolean;
  supportsStreaming?: boolean;
  supportsFunctionCalling?: boolean;
  privacyLevel: PrivacyLevel;
}

// Provider configuration
export interface UniversalProviderConfig {
  name: string;
  type: UniversalProviderType;
  baseUrl: string;
  authType: ProviderAuthType;
  models: UniversalModelConfig[];
  capabilities: ModelCapability[];
  costTier: CostTier;
  performanceProfile: PerformanceProfile;
  healthCheckEndpoint?: string;
  maxRequestsPerMinute?: number;
  maxTokensPerMinute?: number;
  supportsStreaming?: boolean;
  supportsBatching?: boolean;
  customHeaders?: Record<string, string>;
}

// Routing requirements
export interface RoutingRequirements {
  taskType: TaskType;
  priority: Priority;
  capabilities?: ModelCapability[];
  maxLatency?: number;
  maxCost?: number;
  minQuality?: number;
  privacyLevel: PrivacyLevel;
  contextLength?: number;
  outputLength?: number;
  preferredProviders?: UniversalProviderType[];
  excludeProviders?: UniversalProviderType[];
}

// User preferences
export interface UserPreferences {
  defaultProvider?: UniversalProviderType;
  costSensitivity?: "low" | "medium" | "high";
  speedPreference?: "fast" | "balanced" | "thorough";
  privacyStrictness?: "low" | "medium" | "high";
  qualityThreshold?: number; // 0-1
}

// Routing request
export interface UniversalRoutingRequest {
  message: string;
  context?: string;
  requirements: RoutingRequirements;
  userPreferences?: UserPreferences;
  costBudget?: number;
  sessionId?: string;
  metadata?: Record<string, any>;
}

// Model selection result
export interface UniversalModelSelection {
  provider: UniversalProviderType;
  modelId: string;
  modelName: string;
  reason: string;
  confidence: number;
  estimatedCost?: number;
  estimatedLatency?: number;
  alternativeModels?: Array<{
    provider: UniversalProviderType;
    modelId: string;
    reason: string;
  }>;
  metadata?: Record<string, any>;
}

// Cost tracking
export interface CostEntry {
  timestamp: Date;
  provider: UniversalProviderType;
  model: string;
  inputTokens: number;
  outputTokens: number;
  totalCost: number;
  sessionId?: string;
  userId?: string;
  taskType?: TaskType;
}

export interface CostConstraints {
  maxCostPerRequest?: number;
  maxDailyCost?: number;
  maxMonthlyCost?: number;
  alertThresholds?: number[];
}

export interface PerformanceRequirements {
  maxLatency?: number;
  minTokensPerSecond?: number;
  minReliability?: number;
}

// Usage analytics
export interface UsageReport {
  timeframe: {
    start: Date;
    end: Date;
  };
  totalCost: number;
  costByProvider: Record<string, number>;
  costByModel: Record<string, number>;
  tokenUsage: {
    totalInput: number;
    totalOutput: number;
    byProvider: Record<string, { input: number; output: number }>;
  };
  requestCount: number;
  averageLatency: number;
  successRate: number;
  topModels: Array<{ model: string; usage: number; cost: number }>;
  optimizationOpportunities?: Array<{
    suggestion: string;
    potentialSavings: number;
    impact: "low" | "medium" | "high";
  }>;
}

// Health monitoring
export interface ModelHealth {
  provider: UniversalProviderType;
  model: string;
  status: "healthy" | "degraded" | "unavailable";
  lastChecked: Date;
  successRate: number;
  avgLatency: number;
  recentErrors?: Array<{
    timestamp: Date;
    error: string;
    code?: string;
  }>;
}

// Universal response type
export interface UniversalAIResponse {
  content: string;
  provider: UniversalProviderType;
  model: string;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
    cost?: number;
  };
  latency?: number;
  sessionId?: string;
  metadata?: Record<string, any>;
  stream?: Stream<any>;
}

// Error handling
export interface UniversalAIError extends Error {
  provider?: UniversalProviderType;
  model?: string;
  code?: string;
  statusCode?: number;
  details?: any;
  fallbackAvailable?: boolean;
  suggestedAlternative?: {
    provider: UniversalProviderType;
    model: string;
  };
}

// Session management
export interface UniversalSession {
  id: string;
  provider: UniversalProviderType;
  model: string;
  messages: ChatCompletionMessageParam[];
  createdAt: Date;
  lastUsed: Date;
  tokenCount: number;
  cost: number;
  metadata?: Record<string, any>;
}

// Provider-specific configurations
export interface XAIConfig {
  apiKey: string;
  baseUrl?: string;
  defaultModel?: string;
  enableLiveSearch?: boolean;
  searchDepth?: "basic" | "deep";
}

export interface GoogleAIConfig {
  apiKey: string;
  projectId?: string;
  location?: string;
  defaultModel?: string;
  safetySettings?: Record<string, string>;
}

export interface GroqConfig {
  apiKey: string;
  baseUrl?: string;
  defaultModel?: string;
  priorityTier?: "free" | "paid";
}

export interface OllamaConfig {
  host?: string;
  defaultModel?: string;
  autoInstall?: boolean;
  gpuLayers?: number;
  contextSize?: number;
}

// Complete client options
export interface UniversalAIClientOptions {
  // Provider configurations
  providers: {
    azure?: {
      apiKey: string;
      endpoint: string;
      apiVersion?: string;
      deployments?: Record<string, string>;
    };
    openai?: {
      apiKey: string;
      baseUrl?: string;
      orgId?: string;
      models?: Record<string, string>;
    };
    xai?: XAIConfig;
    google?: GoogleAIConfig;
    groq?: GroqConfig;
    ollama?: OllamaConfig;
  };
  
  // Routing configuration
  routing?: {
    strategy?: RoutingStrategy;
    enableFallback?: boolean;
    fallbackChain?: UniversalProviderType[];
    maxRetries?: number;
    retryDelay?: number;
  };
  
  // Cost management
  costManagement?: {
    enableTracking?: boolean;
    constraints?: CostConstraints;
    alerting?: {
      enabled: boolean;
      webhookUrl?: string;
      emailAddress?: string;
    };
  };
  
  // Performance settings
  performance?: {
    requirements?: PerformanceRequirements;
    enableCaching?: boolean;
    cacheTimeout?: number;
    enableBatching?: boolean;
    batchSize?: number;
  };
  
  // Privacy settings
  privacy?: {
    defaultLevel?: PrivacyLevel;
    dataRetention?: "none" | "session" | "persistent";
    encryption?: boolean;
  };
  
  // General settings
  defaultProvider?: UniversalProviderType;
  enableStreaming?: boolean;
  enableLogging?: boolean;
  logLevel?: "error" | "warn" | "info" | "debug";
  timeout?: number;
  maxConcurrentRequests?: number;
}