import { BaseProvider } from "./providers/base-provider.js";
import { OpenAIProvider } from "./providers/openai-provider.js";
import { XAIProvider } from "./providers/xai-provider.js";
import { GoogleProvider } from "./providers/google-provider.js";
import { GroqProvider } from "./providers/groq-provider.js";
import { OllamaProvider } from "./providers/ollama-provider.js";
import { UniversalModelRouter } from "./universal-router.js";
import { CostTracker } from "./cost-tracker.js";
import {
  UniversalAIClientOptions,
  UniversalProviderType,
  UniversalAIResponse,
  UniversalRoutingRequest,
  UniversalModelSelection,
  UniversalSession,
  RoutingStrategy,
  UsageReport,
  ModelHealth,
  UniversalAIError,
  ChatCompletionMessageParam,
  BenchmarkScores,
  UniversalModelConfig
} from "./universal-types.js";

/**
 * Universal AI Client - Main orchestrator for all AI providers
 */
export class UniversalAIClient {
  private providers: Map<UniversalProviderType, BaseProvider> = new Map();
  private router: UniversalModelRouter;
  private costTracker: CostTracker;
  private sessions: Map<string, UniversalSession> = new Map();
  private options: UniversalAIClientOptions;
  private initialized: boolean = false;

  constructor(options: UniversalAIClientOptions) {
    this.options = options;
    this.router = new UniversalModelRouter(
      options.routing?.strategy || "intelligent",
      options.routing?.fallbackChain || ["azure", "openai", "xai", "google", "groq", "ollama"]
    );
    this.costTracker = new CostTracker(options.costManagement?.constraints);
    
    // Setup cost alerts
    if (options.costManagement?.alerting?.enabled) {
      this.costTracker.onAlert((message, cost) => {
        this.handleCostAlert(message, cost);
      });
    }
  }

  /**
   * Initialize all configured providers
   */
  async initialize(): Promise<void> {
    if (this.initialized) return;

    const initPromises: Promise<void>[] = [];

    // Initialize Azure/OpenAI provider
    if (this.options.providers.azure) {
      const azureProvider = new OpenAIProvider(
        this.options.providers.azure.apiKey,
        undefined, // baseUrl not used for Azure
        undefined, // orgId not used for Azure
        true, // isAzure
        this.options.providers.azure.endpoint,
        this.options.providers.azure.apiVersion,
        this.options.providers.azure.deployments
      );
      
      this.providers.set("azure", azureProvider);
      initPromises.push(azureProvider.initialize());
    }

    // Initialize OpenAI provider
    if (this.options.providers.openai) {
      const openaiProvider = new OpenAIProvider(
        this.options.providers.openai.apiKey,
        this.options.providers.openai.baseUrl,
        this.options.providers.openai.orgId,
        false // isAzure
      );
      
      this.providers.set("openai", openaiProvider);
      initPromises.push(openaiProvider.initialize());
    }

    // Initialize xAI provider
    if (this.options.providers.xai) {
      const xaiProvider = new XAIProvider(
        this.options.providers.xai.apiKey,
        this.options.providers.xai.baseUrl,
        this.options.providers.xai.enableLiveSearch,
        this.options.providers.xai.searchDepth
      );
      
      this.providers.set("xai", xaiProvider);
      initPromises.push(xaiProvider.initialize());
    }

    // Initialize Google provider
    if (this.options.providers.google) {
      const googleProvider = new GoogleProvider(
        this.options.providers.google.apiKey,
        this.options.providers.google.projectId,
        this.options.providers.google.location,
        this.options.providers.google.safetySettings
      );
      
      this.providers.set("google", googleProvider);
      initPromises.push(googleProvider.initialize());
    }

    // Initialize Groq provider
    if (this.options.providers.groq) {
      const groqProvider = new GroqProvider(
        this.options.providers.groq.apiKey,
        this.options.providers.groq.baseUrl,
        this.options.providers.groq.priorityTier
      );
      
      this.providers.set("groq", groqProvider);
      initPromises.push(groqProvider.initialize());
    }

    // Initialize Ollama provider (local models)
    if (this.options.providers.ollama) {
      const ollamaProvider = new OllamaProvider(
        this.options.providers.ollama.host,
        this.options.providers.ollama.autoInstall
      );
      
      this.providers.set("ollama", ollamaProvider);
      initPromises.push(ollamaProvider.initialize());
    }

    // Wait for all providers to initialize
    try {
      await Promise.allSettled(initPromises);
      
      // Register all models with the router
      for (const provider of this.providers.values()) {
        for (const model of provider.getModels()) {
          this.router.registerModel(model);
        }
      }

      this.initialized = true;
      
      if (this.options.enableLogging) {
        console.log(`Universal AI Client initialized with ${this.providers.size} providers`);
      }
      
    } catch (error) {
      throw new Error(`Failed to initialize providers: ${error}`);
    }
  }

  /**
   * Smart chat with automatic model selection
   */
  async smartChat(params: {
    message: string;
    context?: string;
    taskType?: string;
    priority?: "speed" | "cost" | "quality" | "privacy";
    privacyLevel?: "public" | "private" | "local-only";
    maxCost?: number;
    maxLatency?: number;
    sessionId?: string;
    temperature?: number;
    maxTokens?: number;
    stream?: boolean;
  }): Promise<UniversalAIResponse & { modelSelection: UniversalModelSelection }> {
    await this.ensureInitialized();

    // Create routing request
    const routingRequest: UniversalRoutingRequest = {
      message: params.message,
      context: params.context,
      requirements: {
        taskType: params.taskType as any || "chat",
        priority: params.priority || "quality",
        privacyLevel: params.privacyLevel || "public",
        maxCost: params.maxCost,
        maxLatency: params.maxLatency
      },
      sessionId: params.sessionId
    };

    // Select optimal model
    const modelSelection = this.router.selectModel(routingRequest);
    
    // Check cost constraints
    if (modelSelection.estimatedCost && !this.costTracker.canAffordRequest(modelSelection.estimatedCost)) {
      throw new Error("Request would exceed cost constraints");
    }

    // Get session messages if sessionId provided
    let messages: ChatCompletionMessageParam[] = [
      { role: "user", content: params.message }
    ];

    if (params.sessionId) {
      const session = this.sessions.get(params.sessionId);
      if (session) {
        messages = [...session.messages, { role: "user", content: params.message }];
      }
    }

    // Execute request with fallback
    const response = await this.executeWithFallback({
      provider: modelSelection.provider,
      modelId: modelSelection.modelId,
      messages,
      temperature: params.temperature,
      maxTokens: params.maxTokens,
      stream: params.stream
    });

    // Track costs
    if (response.usage) {
      this.costTracker.trackUsage(
        response.provider,
        response.model,
        response.usage.promptTokens,
        response.usage.completionTokens,
        response.usage.cost || 0,
        params.sessionId,
        undefined, // userId
        routingRequest.requirements.taskType
      );
    }

    // Update session
    if (params.sessionId) {
      this.updateSession(params.sessionId, messages, response);
    }

    return {
      ...response,
      modelSelection
    };
  }

  /**
   * Chat with a specific model
   */
  async chat(params: {
    provider: UniversalProviderType;
    model: string;
    messages: ChatCompletionMessageParam[];
    temperature?: number;
    maxTokens?: number;
    stream?: boolean;
    sessionId?: string;
    [key: string]: any;
  }): Promise<UniversalAIResponse> {
    await this.ensureInitialized();

    const provider = this.providers.get(params.provider);
    if (!provider) {
      throw new Error(`Provider ${params.provider} not available`);
    }

    if (!provider.hasModel(params.model)) {
      throw new Error(`Model ${params.model} not available on ${params.provider}`);
    }

    // Execute request
    const { provider: _, model: __, messages: ___, sessionId: ____, ...otherParams } = params;
    const response = await provider.chat({
      model: params.model,
      messages: params.messages,
      temperature: params.temperature,
      maxTokens: params.maxTokens,
      stream: params.stream,
      ...otherParams
    });

    // Track costs
    if (response.usage) {
      this.costTracker.trackUsage(
        params.provider,
        params.model,
        response.usage.promptTokens,
        response.usage.completionTokens,
        response.usage.cost || 0,
        params.sessionId
      );
    }

    // Update session
    if (params.sessionId) {
      this.updateSession(params.sessionId, params.messages, response);
    }

    return response;
  }

  /**
   * Generate reasoning response
   */
  async reason(params: {
    query: string;
    context?: string;
    reasoningEffort?: string;
    provider?: UniversalProviderType;
    model?: string;
    maxTokens?: number;
  }): Promise<UniversalAIResponse> {
    await this.ensureInitialized();

    // If no specific model provided, use smart selection
    if (!params.provider || !params.model) {
      const routingRequest: UniversalRoutingRequest = {
        message: params.query,
        context: params.context,
        requirements: {
          taskType: "reasoning",
          priority: "quality",
          privacyLevel: "public",
          capabilities: [{ type: "reasoning", level: "advanced" }]
        }
      };

      const selection = this.router.selectModel(routingRequest);
      params.provider = selection.provider;
      params.model = selection.modelId;
    }

    const provider = this.providers.get(params.provider);
    if (!provider || !provider.reason) {
      throw new Error(`Provider ${params.provider} does not support reasoning`);
    }

    return provider.reason({
      model: params.model,
      query: params.query,
      reasoningEffort: params.reasoningEffort,
      context: params.context,
      maxTokens: params.maxTokens
    });
  }

  /**
   * Generate image
   */
  async generateImage(params: {
    prompt: string;
    provider?: UniversalProviderType;
    model?: string;
    size?: string;
    quality?: string;
    style?: string;
    n?: number;
  }): Promise<UniversalAIResponse> {
    await this.ensureInitialized();

    // If no specific model provided, find one that supports image generation
    if (!params.provider || !params.model) {
      const imageModels = Array.from(this.providers.values())
        .flatMap(p => p.getModelsWithCapability("image"))
        .filter(m => m.capabilities.some(c => c.type === "image"));

      if (imageModels.length === 0) {
        throw new Error("No image generation models available");
      }

      // Use the first available (could enhance with selection logic)
      const model = imageModels[0];
      params.provider = model.provider;
      params.model = model.id;
    }

    const provider = this.providers.get(params.provider);
    if (!provider || !provider.generateImage) {
      throw new Error(`Provider ${params.provider} does not support image generation`);
    }

    return provider.generateImage({
      model: params.model,
      prompt: params.prompt,
      size: params.size,
      quality: params.quality,
      style: params.style,
      n: params.n
    });
  }

  /**
   * Perform search (for models that support it)
   */
  async search(params: {
    query: string;
    provider?: UniversalProviderType;
    model?: string;
    searchDepth?: string;
    maxResults?: number;
  }): Promise<UniversalAIResponse> {
    await this.ensureInitialized();

    // If no specific model provided, find one that supports search
    if (!params.provider || !params.model) {
      const searchModels = Array.from(this.providers.values())
        .flatMap(p => p.getModelsWithCapability("search"));

      if (searchModels.length === 0) {
        throw new Error("No search-capable models available");
      }

      const model = searchModels[0];
      params.provider = model.provider;
      params.model = model.id;
    }

    const provider = this.providers.get(params.provider);
    if (!provider || !provider.search) {
      throw new Error(`Provider ${params.provider} does not support search`);
    }

    return provider.search({
      model: params.model,
      query: params.query,
      searchDepth: params.searchDepth,
      maxResults: params.maxResults
    });
  }

  /**
   * Compare responses from multiple models
   */
  async compareModels(params: {
    message: string;
    models: Array<{ provider: UniversalProviderType; model: string }>;
    temperature?: number;
    maxTokens?: number;
  }): Promise<Array<UniversalAIResponse & { modelInfo: { provider: UniversalProviderType; model: string } }>> {
    await this.ensureInitialized();

    const promises = params.models.map(async modelInfo => {
      try {
        const response = await this.chat({
          provider: modelInfo.provider,
          model: modelInfo.model,
          messages: [{ role: "user", content: params.message }],
          temperature: params.temperature,
          maxTokens: params.maxTokens
        });

        return { ...response, modelInfo };
      } catch (error) {
        return {
          content: `Error: ${error}`,
          provider: modelInfo.provider,
          model: modelInfo.model,
          modelInfo,
          usage: undefined,
          metadata: { error: true }
        };
      }
    });

    return Promise.all(promises);
  }

  /**
   * Get usage report
   */
  getUsageReport(timeframe: { start: Date; end: Date }): UsageReport {
    return this.costTracker.getUsageReport(timeframe);
  }

  /**
   * Get current spending status
   */
  getSpendingStatus() {
    return this.costTracker.getSpendingStatus();
  }

  /**
   * Get available models
   */
  getAvailableModels(): Array<{
    provider: UniversalProviderType;
    models: string[];
  }> {
    return Array.from(this.providers.entries()).map(([provider, providerInstance]) => ({
      provider,
      models: providerInstance.getModels().map(m => m.id)
    }));
  }

  /**
   * Check health of all providers and models
   */
  async checkHealth(): Promise<Record<string, ModelHealth[]>> {
    await this.ensureInitialized();

    const healthChecks: Record<string, ModelHealth[]> = {};

    for (const [providerName, provider] of this.providers.entries()) {
      healthChecks[providerName] = [];
      
      for (const model of provider.getModels()) {
        try {
          const health = await provider.checkHealth(model.id);
          healthChecks[providerName].push(health);
        } catch (error) {
          healthChecks[providerName].push({
            provider: providerName,
            model: model.id,
            status: "unavailable",
            lastChecked: new Date(),
            successRate: 0,
            avgLatency: 0,
            recentErrors: [{
              timestamp: new Date(),
              error: error instanceof Error ? error.message : String(error)
            }]
          });
        }
      }
    }

    return healthChecks;
  }

  /**
   * Create or get a session
   */
  createSession(sessionId?: string): string {
    const id = sessionId || `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    if (!this.sessions.has(id)) {
      this.sessions.set(id, {
        id,
        provider: "azure", // Will be set when first used
        model: "", // Will be set when first used
        messages: [],
        createdAt: new Date(),
        lastUsed: new Date(),
        tokenCount: 0,
        cost: 0
      });
    }

    return id;
  }

  /**
   * Get session info
   */
  getSession(sessionId: string): UniversalSession | undefined {
    return this.sessions.get(sessionId);
  }

  /**
   * Clear a session
   */
  clearSession(sessionId: string): boolean {
    return this.sessions.delete(sessionId);
  }

  /**
   * List all sessions
   */
  listSessions(): UniversalSession[] {
    return Array.from(this.sessions.values());
  }

  /**
   * Clear old sessions
   */
  clearOldSessions(olderThanHours: number = 24): number {
    const cutoff = new Date(Date.now() - olderThanHours * 60 * 60 * 1000);
    let cleared = 0;

    for (const [id, session] of this.sessions.entries()) {
      if (session.lastUsed < cutoff) {
        this.sessions.delete(id);
        cleared++;
      }
    }

    return cleared;
  }

  /**
   * Execute request with fallback providers
   */
  private async executeWithFallback(params: {
    provider: UniversalProviderType;
    modelId: string;
    messages: ChatCompletionMessageParam[];
    temperature?: number;
    maxTokens?: number;
    stream?: boolean;
  }): Promise<UniversalAIResponse> {
    const maxRetries = this.options.routing?.maxRetries || 3;
    const fallbackChain = this.options.routing?.fallbackChain || [params.provider];
    
    let lastError: Error | undefined;

    for (let attempt = 0; attempt < maxRetries; attempt++) {
      for (const providerType of fallbackChain) {
        const provider = this.providers.get(providerType);
        
        if (!provider) continue;

        // Find equivalent model on this provider
        const equivalentModel = this.findEquivalentModel(params.modelId, provider);
        if (!equivalentModel) continue;

        try {
          const response = await provider.chat({
            model: equivalentModel,
            messages: params.messages,
            temperature: params.temperature,
            maxTokens: params.maxTokens,
            stream: params.stream
          });

          // If this is not the original provider, log the fallback
          if (providerType !== params.provider && this.options.enableLogging) {
            console.log(`Fallback: Used ${providerType}:${equivalentModel} instead of ${params.provider}:${params.modelId}`);
          }

          return response;

        } catch (error) {
          lastError = error as Error;
          
          if (this.options.enableLogging) {
            console.warn(`Failed ${providerType}:${equivalentModel} - ${error}`);
          }

          // Wait before retry
          if (this.options.routing?.retryDelay) {
            await new Promise(resolve => setTimeout(resolve, this.options.routing!.retryDelay));
          }
        }
      }
    }

    throw lastError || new Error("All fallback attempts failed");
  }

  /**
   * Find equivalent model on a different provider
   */
  private findEquivalentModel(originalModelId: string, provider: BaseProvider): string | undefined {
    const models = provider.getModels();
    
    // Try exact match first
    const exactMatch = models.find(m => m.id === originalModelId);
    if (exactMatch) return exactMatch.id;

    // Try to find similar capability model
    const originalProvider = Array.from(this.providers.values())
      .find(p => p.hasModel(originalModelId));
    
    if (!originalProvider) return models[0]?.id; // Fallback to first available

    const originalModel = originalProvider.getModel(originalModelId);
    if (!originalModel) return models[0]?.id;

    // Find model with similar capabilities
    const similar = models.find(m => 
      m.useCases.some(use => originalModel.useCases.includes(use)) &&
      m.capabilities.some(cap => 
        originalModel.capabilities.some(oCap => oCap.type === cap.type)
      )
    );

    return similar?.id || models[0]?.id;
  }

  /**
   * Update session with new messages
   */
  private updateSession(
    sessionId: string,
    messages: ChatCompletionMessageParam[],
    response: UniversalAIResponse
  ): void {
    let session = this.sessions.get(sessionId);
    
    if (!session) {
      session = {
        id: sessionId,
        provider: response.provider,
        model: response.model,
        messages: [],
        createdAt: new Date(),
        lastUsed: new Date(),
        tokenCount: 0,
        cost: 0
      };
      this.sessions.set(sessionId, session);
    }

    // Update session
    session.messages = [
      ...messages,
      { role: "assistant", content: response.content }
    ];
    session.lastUsed = new Date();
    session.provider = response.provider;
    session.model = response.model;

    if (response.usage) {
      session.tokenCount += response.usage.totalTokens;
      session.cost += response.usage.cost || 0;
    }
  }

  /**
   * Handle cost alerts
   */
  private handleCostAlert(message: string, cost: number): void {
    if (this.options.enableLogging) {
      console.warn(`Cost Alert: ${message} ($${cost.toFixed(4)})`);
    }

    // TODO: Implement webhook/email notifications based on options
    const alerting = this.options.costManagement?.alerting;
    if (alerting?.webhookUrl) {
      // Send webhook notification
    }
    if (alerting?.emailAddress) {
      // Send email notification
    }
  }

  /**
   * Ensure client is initialized
   */
  private async ensureInitialized(): Promise<void> {
    if (!this.initialized) {
      await this.initialize();
    }
  }

  /**
   * Advanced model comparison with detailed analysis
   */
  async analyzeModelPerformance(params: {
    testPrompts: string[];
    models?: Array<{ provider: UniversalProviderType; model: string }>;
    metrics?: Array<"quality" | "speed" | "cost" | "consistency">;
  }): Promise<{
    summary: Record<string, any>;
    detailed: Array<{
      model: string;
      provider: string;
      averageLatency: number;
      averageCost: number;
      qualityScore: number;
      consistencyScore: number;
      responses: Array<{
        prompt: string;
        response: string;
        latency: number;
        cost: number;
        tokens: number;
      }>;
    }>;
  }> {
    await this.ensureInitialized();

    // Use provided models or auto-select representative models
    const modelsToTest = params.models || this.getRepresentativeModels();
    const results = [];

    for (const modelInfo of modelsToTest) {
      const modelResults = {
        model: modelInfo.model,
        provider: modelInfo.provider,
        averageLatency: 0,
        averageCost: 0,
        qualityScore: 0,
        consistencyScore: 0,
        responses: [] as any[]
      };

      const responses = [];
      
      for (const prompt of params.testPrompts) {
        try {
          const response = await this.chat({
            provider: modelInfo.provider,
            model: modelInfo.model,
            messages: [{ role: "user", content: prompt }],
            temperature: 0.3 // Lower temperature for consistency
          });

          const responseData = {
            prompt,
            response: response.content,
            latency: response.latency || 0,
            cost: response.usage?.cost || 0,
            tokens: response.usage?.totalTokens || 0
          };

          responses.push(responseData);
          modelResults.responses.push(responseData);
        } catch (error) {
          // Record failed responses
          modelResults.responses.push({
            prompt,
            response: `ERROR: ${error}`,
            latency: 0,
            cost: 0,
            tokens: 0
          });
        }
      }

      // Calculate averages
      const validResponses = responses.filter(r => !r.response.startsWith("ERROR"));
      if (validResponses.length > 0) {
        modelResults.averageLatency = validResponses.reduce((sum, r) => sum + r.latency, 0) / validResponses.length;
        modelResults.averageCost = validResponses.reduce((sum, r) => sum + r.cost, 0) / validResponses.length;
        modelResults.qualityScore = this.calculateQualityScore(validResponses);
        modelResults.consistencyScore = this.calculateConsistencyScore(validResponses);
      }

      results.push(modelResults);
    }

    // Generate summary
    const summary = this.generatePerformanceSummary(results);

    return { summary, detailed: results };
  }

  /**
   * Get representative models for comparison
   */
  private getRepresentativeModels(): Array<{ provider: UniversalProviderType; model: string }> {
    const representatives = [];
    
    for (const [providerType, provider] of this.providers.entries()) {
      const models = provider.getModels();
      if (models.length > 0) {
        // Select the most capable model from each provider
        const bestModel = models.reduce((best, current) => {
          const bestQuality = this.getModelQuality(best);
          const currentQuality = this.getModelQuality(current);
          return currentQuality > bestQuality ? current : best;
        });
        
        representatives.push({
          provider: providerType,
          model: bestModel.id
        });
      }
    }
    
    return representatives;
  }

  /**
   * Calculate quality score based on response characteristics
   */
  private calculateQualityScore(responses: any[]): number {
    if (responses.length === 0) return 0;

    let totalScore = 0;
    
    for (const response of responses) {
      let score = 50; // Base score
      
      // Length appropriateness (not too short, not excessive)
      const length = response.response.length;
      if (length > 50 && length < 2000) score += 15;
      
      // Check for coherence indicators
      if (!response.response.includes("I cannot") && 
          !response.response.includes("I don't know")) {
        score += 10;
      }
      
      // Check for structure (paragraphs, lists, etc.)
      if (response.response.includes("\n") || response.response.includes("•")) {
        score += 10;
      }
      
      // Penalize errors or refusals
      if (response.response.toLowerCase().includes("error") ||
          response.response.toLowerCase().includes("cannot")) {
        score -= 20;
      }
      
      totalScore += score;
    }
    
    return Math.max(0, Math.min(100, totalScore / responses.length));
  }

  /**
   * Calculate consistency score
   */
  private calculateConsistencyScore(responses: any[]): number {
    if (responses.length < 2) return 100;

    // Simple consistency check based on response length variance
    const lengths = responses.map(r => r.response.length);
    const avgLength = lengths.reduce((a, b) => a + b, 0) / lengths.length;
    const variance = lengths.reduce((sum, len) => sum + Math.pow(len - avgLength, 2), 0) / lengths.length;
    const stdDev = Math.sqrt(variance);
    
    // Lower standard deviation = higher consistency
    const consistencyScore = Math.max(0, 100 - (stdDev / avgLength) * 100);
    
    return Math.min(100, consistencyScore);
  }

  /**
   * Generate performance summary
   */
  private generatePerformanceSummary(results: any[]): Record<string, any> {
    const validResults = results.filter(r => r.responses.some((resp: any) => !resp.response.startsWith("ERROR")));
    
    if (validResults.length === 0) {
      return { error: "No valid results to analyze" };
    }

    // Find best performers by category
    const fastestModel = validResults.reduce((min, current) => 
      current.averageLatency < min.averageLatency ? current : min
    );
    
    const cheapestModel = validResults.reduce((min, current) => 
      current.averageCost < min.averageCost ? current : min
    );
    
    const highestQuality = validResults.reduce((max, current) => 
      current.qualityScore > max.qualityScore ? current : max
    );
    
    const mostConsistent = validResults.reduce((max, current) => 
      current.consistencyScore > max.consistencyScore ? current : max
    );

    return {
      modelsCompared: validResults.length,
      categories: {
        speed: {
          winner: `${fastestModel.provider}:${fastestModel.model}`,
          latency: `${fastestModel.averageLatency.toFixed(2)}s`
        },
        cost: {
          winner: `${cheapestModel.provider}:${cheapestModel.model}`,
          averageCost: `$${cheapestModel.averageCost.toFixed(4)}`
        },
        quality: {
          winner: `${highestQuality.provider}:${highestQuality.model}`,
          score: highestQuality.qualityScore.toFixed(1)
        },
        consistency: {
          winner: `${mostConsistent.provider}:${mostConsistent.model}`,
          score: mostConsistent.consistencyScore.toFixed(1)
        }
      },
      recommendations: {
        general: `${highestQuality.provider}:${highestQuality.model}`,
        budget: `${cheapestModel.provider}:${cheapestModel.model}`,
        speed: `${fastestModel.provider}:${fastestModel.model}`,
        reliable: `${mostConsistent.provider}:${mostConsistent.model}`
      }
    };
  }

  /**
   * Get model quality score
   */
  private getModelQuality(model: UniversalModelConfig): number {
    const benchmarks = model.benchmarkScores;
    if (!benchmarks) return 0.7; // Default quality

    // Weight different benchmarks
    let totalScore = 0;
    let weights = 0;

    if (benchmarks.mmlu !== undefined) {
      totalScore += benchmarks.mmlu * 0.3;
      weights += 0.3;
    }
    if (benchmarks.humanEval !== undefined) {
      totalScore += benchmarks.humanEval * 0.25;
      weights += 0.25;
    }
    if (benchmarks.gpqa !== undefined) {
      totalScore += benchmarks.gpqa * 0.2;
      weights += 0.2;
    }
    if (benchmarks.humanitysLastExam !== undefined) {
      totalScore += benchmarks.humanitysLastExam * 0.15;
      weights += 0.15;
    }

    return weights > 0 ? totalScore / (weights * 100) : 0.7;
  }

  /**
   * Get model recommendations for specific use cases
   */
  getModelRecommendations(useCase: string): Array<{
    provider: UniversalProviderType;
    model: string;
    reason: string;
    score: number;
  }> {
    const recommendations = [];
    
    for (const [providerType, provider] of this.providers.entries()) {
      const models = provider.getModels();
      
      for (const model of models) {
        if (model.useCases.includes(useCase as any) || 
            model.bestFor.some(bf => bf.includes(useCase))) {
          
          let score = 50;
          
          // Score based on specialization
          if (model.bestFor.some(bf => bf.includes(useCase))) score += 30;
          if (model.useCases.includes(useCase as any)) score += 20;
          
          // Score based on capabilities
          const relevantCaps = model.capabilities.filter(cap => 
            cap.type === useCase || useCase.includes(cap.type)
          );
          score += relevantCaps.length * 10;
          
          // Score based on performance for this use case
          if (useCase === "speed" || useCase === "real-time") {
            score += Math.min(model.performanceMetrics.tokensPerSecond / 10, 30);
          }
          if (useCase === "cost" || useCase === "budget") {
            const avgCost = (model.costPerMillionTokens.input + model.costPerMillionTokens.output) / 2;
            score += Math.max(0, 30 - avgCost * 3);
          }
          
          recommendations.push({
            provider: providerType,
            model: model.id,
            reason: `Specialized for ${useCase}`,
            score
          });
        }
      }
    }
    
    return recommendations
      .sort((a, b) => b.score - a.score)
      .slice(0, 5); // Top 5 recommendations
  }

  /**
   * Clean up resources
   */
  async cleanup(): Promise<void> {
    for (const provider of this.providers.values()) {
      await provider.cleanup();
    }
    
    this.providers.clear();
    this.sessions.clear();
    this.initialized = false;
  }
}