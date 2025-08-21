import {
  UniversalProviderType,
  UniversalModelConfig,
  UniversalAIResponse,
  UniversalAIError,
  ModelHealth,
  PerformanceMetrics,
  ChatCompletionMessageParam
} from "../universal-types.js";

/**
 * Abstract base class for all AI providers
 */
export abstract class BaseProvider {
  protected name: UniversalProviderType;
  protected baseUrl: string;
  protected apiKey?: string;
  protected models: Map<string, UniversalModelConfig>;
  protected healthStatus: Map<string, ModelHealth>;
  protected requestCount: number = 0;
  protected errorCount: number = 0;
  protected totalLatency: number = 0;

  constructor(name: UniversalProviderType, baseUrl: string, apiKey?: string) {
    this.name = name;
    this.baseUrl = baseUrl;
    this.apiKey = apiKey;
    this.models = new Map();
    this.healthStatus = new Map();
  }

  /**
   * Initialize the provider and load available models
   */
  abstract initialize(): Promise<void>;

  /**
   * Send a chat completion request
   */
  abstract chat(params: {
    model: string;
    messages: ChatCompletionMessageParam[];
    temperature?: number;
    maxTokens?: number;
    stream?: boolean;
    [key: string]: any;
  }): Promise<UniversalAIResponse>;

  /**
   * Send a reasoning request (for models that support it)
   */
  async reason?(params: {
    model: string;
    query: string;
    reasoningEffort?: string;
    context?: string;
    maxTokens?: number;
    [key: string]: any;
  }): Promise<UniversalAIResponse> {
    throw this.buildError(
      `Provider ${this.name} does not support reasoning requests`,
      "CAPABILITY_ERROR",
      400
    );
  }

  /**
   * Generate an image (for models that support it)
   */
  async generateImage?(params: {
    model: string;
    prompt: string;
    size?: string;
    quality?: string;
    n?: number;
    [key: string]: any;
  }): Promise<UniversalAIResponse> {
    throw this.buildError(
      `Provider ${this.name} does not support image generation`,
      "CAPABILITY_ERROR",
      400
    );
  }

  /**
   * Perform a web search (for models that support it)
   */
  async search?(params: {
    model: string;
    query: string;
    searchDepth?: string;
    maxResults?: number;
    [key: string]: any;
  }): Promise<UniversalAIResponse> {
    throw this.buildError(
      `Provider ${this.name} does not support web search`,
      "CAPABILITY_ERROR",
      400
    );
  }

  /**
   * Check health status of a specific model
   */
  async checkHealth(modelId: string): Promise<ModelHealth> {
    try {
      const startTime = Date.now();
      
      // Simple health check - attempt a minimal request
      await this.chat({
        model: modelId,
        messages: [{ role: "user", content: "Hi" }],
        maxTokens: 1
      });
      
      const latency = (Date.now() - startTime) / 1000;
      
      const health: ModelHealth = {
        provider: this.name,
        model: modelId,
        status: "healthy",
        lastChecked: new Date(),
        successRate: this.calculateSuccessRate(),
        avgLatency: this.calculateAverageLatency()
      };
      
      this.healthStatus.set(modelId, health);
      return health;
      
    } catch (error) {
      const health: ModelHealth = {
        provider: this.name,
        model: modelId,
        status: "unavailable",
        lastChecked: new Date(),
        successRate: this.calculateSuccessRate(),
        avgLatency: this.calculateAverageLatency(),
        recentErrors: [{
          timestamp: new Date(),
          error: error instanceof Error ? error.message : String(error)
        }]
      };
      
      this.healthStatus.set(modelId, health);
      return health;
    }
  }

  /**
   * Get all available models
   */
  getModels(): UniversalModelConfig[] {
    return Array.from(this.models.values());
  }

  /**
   * Get a specific model configuration
   */
  getModel(modelId: string): UniversalModelConfig | undefined {
    return this.models.get(modelId);
  }

  /**
   * Check if a model is available
   */
  hasModel(modelId: string): boolean {
    return this.models.has(modelId);
  }

  /**
   * Get provider name
   */
  getName(): UniversalProviderType {
    return this.name;
  }

  /**
   * Track a successful request
   */
  protected trackSuccess(latency: number): void {
    this.requestCount++;
    this.totalLatency += latency;
  }

  /**
   * Track a failed request
   */
  protected trackError(error: Error): void {
    this.requestCount++;
    this.errorCount++;
  }

  /**
   * Calculate success rate
   */
  protected calculateSuccessRate(): number {
    if (this.requestCount === 0) return 1;
    return (this.requestCount - this.errorCount) / this.requestCount;
  }

  /**
   * Calculate average latency
   */
  protected calculateAverageLatency(): number {
    if (this.requestCount === 0) return 0;
    return this.totalLatency / (this.requestCount - this.errorCount);
  }

  /**
   * Build error object
   */
  protected buildError(
    message: string,
    code?: string,
    statusCode?: number,
    details?: any
  ): UniversalAIError {
    const error = new Error(message) as UniversalAIError;
    error.provider = this.name;
    error.code = code;
    error.statusCode = statusCode;
    error.details = details;
    return error;
  }

  /**
   * Format messages for the provider's expected format
   */
  protected abstract formatMessages(
    messages: ChatCompletionMessageParam[]
  ): any;

  /**
   * Parse provider response to universal format
   */
  protected abstract parseResponse(
    response: any,
    model: string
  ): UniversalAIResponse;

  /**
   * Validate API key or authentication
   */
  protected validateAuth(): void {
    if (!this.apiKey && this.name !== "ollama") {
      throw this.buildError(
        `API key not configured for ${this.name} provider`,
        "AUTH_ERROR",
        401
      );
    }
  }

  /**
   * Get performance metrics for a model
   */
  getPerformanceMetrics(modelId: string): PerformanceMetrics | undefined {
    const model = this.models.get(modelId);
    return model?.performanceMetrics;
  }

  /**
   * Estimate cost for a request
   */
  estimateCost(
    modelId: string,
    inputTokens: number,
    outputTokens: number
  ): number {
    const model = this.models.get(modelId);
    if (!model) return 0;
    
    const inputCost = (inputTokens / 1_000_000) * model.costPerMillionTokens.input;
    const outputCost = (outputTokens / 1_000_000) * model.costPerMillionTokens.output;
    
    return inputCost + outputCost;
  }

  /**
   * Check if provider supports a capability
   */
  supportsCapability(capability: string): boolean {
    return Array.from(this.models.values()).some(
      model => model.capabilities.some(c => c.type === capability)
    );
  }

  /**
   * Get models that support a specific capability
   */
  getModelsWithCapability(capability: string): UniversalModelConfig[] {
    return Array.from(this.models.values()).filter(
      model => model.capabilities.some(c => c.type === capability)
    );
  }

  /**
   * Clean up resources
   */
  async cleanup(): Promise<void> {
    // Override in subclasses if needed
  }
}