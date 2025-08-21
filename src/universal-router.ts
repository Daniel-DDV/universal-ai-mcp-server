import {
  UniversalProviderType,
  UniversalModelConfig,
  UniversalModelSelection,
  UniversalRoutingRequest,
  RoutingStrategy,
  TaskType,
  Priority,
  PrivacyLevel,
  UserPreferences
} from "./universal-types.js";

/**
 * Intelligent universal model router for optimal model selection
 */
export class UniversalModelRouter {
  private models: Map<string, UniversalModelConfig> = new Map();
  private providers: Map<UniversalProviderType, boolean> = new Map();
  private defaultStrategy: RoutingStrategy;
  private fallbackChain: UniversalProviderType[];

  constructor(
    defaultStrategy: RoutingStrategy = "intelligent",
    fallbackChain: UniversalProviderType[] = ["azure", "openai", "xai", "google", "groq", "ollama"]
  ) {
    this.defaultStrategy = defaultStrategy;
    this.fallbackChain = fallbackChain;
  }

  /**
   * Register a model with the router
   */
  registerModel(model: UniversalModelConfig): void {
    const key = `${model.provider}:${model.id}`;
    this.models.set(key, model);
    this.providers.set(model.provider, true);
  }

  /**
   * Get all registered models
   */
  getAllModels(): UniversalModelConfig[] {
    return Array.from(this.models.values());
  }

  /**
   * Get models for a specific provider
   */
  getProviderModels(provider: UniversalProviderType): UniversalModelConfig[] {
    return Array.from(this.models.values()).filter(m => m.provider === provider);
  }

  /**
   * Select optimal model based on request parameters
   */
  selectModel(request: UniversalRoutingRequest): UniversalModelSelection {
    const strategy = this.determineStrategy(request);
    
    switch (strategy) {
      case "cost-optimized":
        return this.selectByCost(request);
      case "speed-optimized":
        return this.selectBySpeed(request);
      case "privacy-first":
        return this.selectByPrivacy(request);
      case "quality-first":
        return this.selectByQuality(request);
      case "intelligent":
      default:
        return this.selectIntelligently(request);
    }
  }

  /**
   * Intelligent model selection considering all factors
   */
  private selectIntelligently(request: UniversalRoutingRequest): UniversalModelSelection {
    const candidates = this.filterCandidates(request);
    
    if (candidates.length === 0) {
      throw new Error("No suitable models found for the given requirements");
    }

    // Score each candidate
    const scoredCandidates = candidates.map(model => ({
      model,
      score: this.calculateIntelligentScore(model, request)
    }));

    // Sort by score (highest first)
    scoredCandidates.sort((a, b) => b.score - a.score);
    const bestModel = scoredCandidates[0].model;

    return {
      provider: bestModel.provider,
      modelId: bestModel.id,
      modelName: bestModel.displayName,
      reason: this.generateIntelligentReason(bestModel, request, scoredCandidates[0].score),
      confidence: Math.min(scoredCandidates[0].score / 100, 1.0),
      estimatedCost: this.estimateCost(bestModel, request),
      estimatedLatency: bestModel.performanceMetrics.avgLatency,
      alternativeModels: scoredCandidates.slice(1, 4).map(sc => ({
        provider: sc.model.provider,
        modelId: sc.model.id,
        reason: `Alternative with score ${sc.score.toFixed(1)}`
      }))
    };
  }

  /**
   * Select model optimized for cost
   */
  private selectByCost(request: UniversalRoutingRequest): UniversalModelSelection {
    const candidates = this.filterCandidates(request);
    
    if (candidates.length === 0) {
      throw new Error("No suitable models found for the given requirements");
    }

    // Find the cheapest model that meets requirements
    const cheapest = candidates.reduce((min, model) => {
      const modelCost = this.estimateCost(model, request);
      const minCost = this.estimateCost(min, request);
      return modelCost < minCost ? model : min;
    });

    return {
      provider: cheapest.provider,
      modelId: cheapest.id,
      modelName: cheapest.displayName,
      reason: "Selected for optimal cost efficiency",
      confidence: 0.9,
      estimatedCost: this.estimateCost(cheapest, request),
      estimatedLatency: cheapest.performanceMetrics.avgLatency
    };
  }

  /**
   * Select model optimized for speed
   */
  private selectBySpeed(request: UniversalRoutingRequest): UniversalModelSelection {
    const candidates = this.filterCandidates(request);
    
    if (candidates.length === 0) {
      throw new Error("No suitable models found for the given requirements");
    }

    // Find the fastest model
    const fastest = candidates.reduce((min, model) => 
      model.performanceMetrics.avgLatency < min.performanceMetrics.avgLatency ? model : min
    );

    return {
      provider: fastest.provider,
      modelId: fastest.id,
      modelName: fastest.displayName,
      reason: "Selected for optimal speed performance",
      confidence: 0.95,
      estimatedCost: this.estimateCost(fastest, request),
      estimatedLatency: fastest.performanceMetrics.avgLatency
    };
  }

  /**
   * Select model for privacy requirements
   */
  private selectByPrivacy(request: UniversalRoutingRequest): UniversalModelSelection {
    let candidates = this.filterCandidates(request);
    
    // Priority for local models when privacy is required
    if (request.requirements.privacyLevel === "local-only") {
      candidates = candidates.filter(m => m.privacyLevel === "local-only");
    } else if (request.requirements.privacyLevel === "private") {
      candidates = candidates.filter(m => 
        m.privacyLevel === "local-only" || m.privacyLevel === "private"
      );
    }

    if (candidates.length === 0) {
      throw new Error("No models available that meet privacy requirements");
    }

    // Among privacy-compliant models, select by quality
    const best = candidates.reduce((max, model) => {
      const modelQuality = this.getModelQuality(model);
      const maxQuality = this.getModelQuality(max);
      return modelQuality > maxQuality ? model : max;
    });

    return {
      provider: best.provider,
      modelId: best.id,
      modelName: best.displayName,
      reason: `Selected for ${request.requirements.privacyLevel} privacy compliance`,
      confidence: 0.85,
      estimatedCost: this.estimateCost(best, request),
      estimatedLatency: best.performanceMetrics.avgLatency
    };
  }

  /**
   * Select model optimized for quality
   */
  private selectByQuality(request: UniversalRoutingRequest): UniversalModelSelection {
    const candidates = this.filterCandidates(request);
    
    if (candidates.length === 0) {
      throw new Error("No suitable models found for the given requirements");
    }

    // Find the highest quality model
    const highest = candidates.reduce((max, model) => {
      const modelQuality = this.getModelQuality(model);
      const maxQuality = this.getModelQuality(max);
      return modelQuality > maxQuality ? model : max;
    });

    return {
      provider: highest.provider,
      modelId: highest.id,
      modelName: highest.displayName,
      reason: "Selected for maximum quality performance",
      confidence: 0.92,
      estimatedCost: this.estimateCost(highest, request),
      estimatedLatency: highest.performanceMetrics.avgLatency
    };
  }

  /**
   * Filter candidate models based on requirements
   */
  private filterCandidates(request: UniversalRoutingRequest): UniversalModelConfig[] {
    const { requirements } = request;
    
    let candidates = Array.from(this.models.values());

    // Filter by task type compatibility
    candidates = candidates.filter(model => 
      model.useCases.includes(requirements.taskType)
    );

    // Filter by required capabilities
    if (requirements.capabilities) {
      candidates = candidates.filter(model =>
        requirements.capabilities!.every(reqCap =>
          model.capabilities.some(modelCap => 
            modelCap.type === reqCap.type && 
            this.compareCapabilityLevels(modelCap.level, reqCap.level) >= 0
          )
        )
      );
    }

    // Filter by privacy level
    candidates = candidates.filter(model => 
      this.isPrivacyCompliant(model.privacyLevel, requirements.privacyLevel)
    );

    // Filter by latency requirements
    if (requirements.maxLatency) {
      candidates = candidates.filter(model => 
        model.performanceMetrics.avgLatency <= requirements.maxLatency!
      );
    }

    // Filter by cost requirements
    if (requirements.maxCost) {
      candidates = candidates.filter(model => 
        this.estimateCost(model, request) <= requirements.maxCost!
      );
    }

    // Filter by quality requirements
    if (requirements.minQuality) {
      candidates = candidates.filter(model => 
        this.getModelQuality(model) >= requirements.minQuality!
      );
    }

    // Filter by preferred/excluded providers
    if (requirements.preferredProviders) {
      const preferred = candidates.filter(model => 
        requirements.preferredProviders!.includes(model.provider)
      );
      if (preferred.length > 0) candidates = preferred;
    }

    if (requirements.excludeProviders) {
      candidates = candidates.filter(model => 
        !requirements.excludeProviders!.includes(model.provider)
      );
    }

    return candidates;
  }

  /**
   * Calculate intelligent score for model selection
   */
  private calculateIntelligentScore(
    model: UniversalModelConfig, 
    request: UniversalRoutingRequest
  ): number {
    let score = 50; // Base score

    // Task compatibility score (0-20 points)
    if (model.useCases.includes(request.requirements.taskType)) {
      score += 20;
      
      // Bonus for exact matches in bestFor
      if (model.bestFor.some(use => this.matchesTaskIntent(use, request.message))) {
        score += 10;
      }
    }

    // Quality score based on benchmarks (0-25 points)
    const qualityScore = this.getModelQuality(model) * 25;
    score += qualityScore;

    // Speed score (0-15 points) - inverse of latency
    const maxLatency = 30; // 30 seconds max
    const speedScore = Math.max(0, (maxLatency - model.performanceMetrics.avgLatency) / maxLatency * 15);
    score += speedScore;

    // Cost efficiency score (0-20 points)
    const estimatedCost = this.estimateCost(model, request);
    const maxCost = 0.50; // $0.50 max per request
    const costScore = Math.max(0, (maxCost - Math.min(estimatedCost, maxCost)) / maxCost * 20);
    score += costScore;

    // Reliability score (0-10 points)
    score += model.performanceMetrics.reliabilityScore * 10;

    // Privacy bonus/penalty
    if (request.requirements.privacyLevel === "local-only" && model.privacyLevel === "local-only") {
      score += 15;
    } else if (request.requirements.privacyLevel === "private" && model.privacyLevel !== "public") {
      score += 10;
    }

    // User preference adjustments
    if (request.userPreferences) {
      score += this.applyUserPreferences(score, model, request.userPreferences);
    }

    return Math.round(score);
  }

  /**
   * Apply user preferences to adjust score
   */
  private applyUserPreferences(
    baseScore: number, 
    model: UniversalModelConfig, 
    preferences: UserPreferences
  ): number {
    let adjustment = 0;

    // Default provider preference
    if (preferences.defaultProvider === model.provider) {
      adjustment += 10;
    }

    // Cost sensitivity adjustment
    const costMultiplier = {
      "low": 0.5,
      "medium": 1.0,
      "high": 2.0
    }[preferences.costSensitivity || "medium"];
    
    const estimatedCost = model.costPerMillionTokens.input + model.costPerMillionTokens.output;
    if (estimatedCost < 5.0 && preferences.costSensitivity === "high") {
      adjustment += 8;
    }

    // Speed preference adjustment
    if (preferences.speedPreference === "fast" && model.performanceMetrics.avgLatency < 3.0) {
      adjustment += 8;
    }

    return adjustment;
  }

  /**
   * Determine routing strategy based on request
   */
  private determineStrategy(request: UniversalRoutingRequest): RoutingStrategy {
    // Check for explicit strategy
    if (request.userPreferences?.defaultProvider) {
      return "intelligent"; // Use intelligent routing but with preferences
    }

    // Analyze priority
    switch (request.requirements.priority) {
      case "cost":
        return "cost-optimized";
      case "speed":
        return "speed-optimized";
      case "privacy":
        return "privacy-first";
      case "quality":
        return "quality-first";
      default:
        return this.defaultStrategy;
    }
  }

  /**
   * Check if model privacy level meets requirements
   */
  private isPrivacyCompliant(modelPrivacy: PrivacyLevel, required: PrivacyLevel): boolean {
    const privacyHierarchy = { "local-only": 3, "private": 2, "public": 1 };
    return privacyHierarchy[modelPrivacy] >= privacyHierarchy[required];
  }

  /**
   * Compare capability levels
   */
  private compareCapabilityLevels(modelLevel: string, requiredLevel: string): number {
    const levels = { "basic": 1, "advanced": 2, "expert": 3 };
    return (levels[modelLevel as keyof typeof levels] || 0) - 
           (levels[requiredLevel as keyof typeof levels] || 0);
  }

  /**
   * Calculate model quality score (0-1)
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
    if (benchmarks.mathBench !== undefined) {
      totalScore += benchmarks.mathBench * 0.1;
      weights += 0.1;
    }

    return weights > 0 ? totalScore / (weights * 100) : 0.7;
  }

  /**
   * Estimate cost for a request
   */
  private estimateCost(model: UniversalModelConfig, request: UniversalRoutingRequest): number {
    // Rough token estimation
    const inputTokens = Math.max(request.message.length / 4, 100); // ~4 chars per token
    const outputTokens = request.requirements.outputLength || 500; // Default output length

    const inputCost = (inputTokens / 1_000_000) * model.costPerMillionTokens.input;
    const outputCost = (outputTokens / 1_000_000) * model.costPerMillionTokens.output;

    return inputCost + outputCost;
  }

  /**
   * Generate reason for intelligent selection
   */
  private generateIntelligentReason(
    model: UniversalModelConfig, 
    request: UniversalRoutingRequest, 
    score: number
  ): string {
    const reasons = [];

    if (model.useCases.includes(request.requirements.taskType)) {
      reasons.push(`optimized for ${request.requirements.taskType} tasks`);
    }

    if (score > 85) {
      reasons.push("highest overall score");
    } else if (model.performanceMetrics.avgLatency < 2.0) {
      reasons.push("excellent response speed");
    } else if (this.estimateCost(model, request) < 0.01) {
      reasons.push("cost-effective");
    }

    if (model.performanceMetrics.reliabilityScore > 0.95) {
      reasons.push("high reliability");
    }

    return `Selected ${model.displayName}: ${reasons.join(", ")} (score: ${score})`;
  }

  /**
   * Check if a model capability matches task intent
   */
  private matchesTaskIntent(capability: string, message: string): boolean {
    const lowerMessage = message.toLowerCase();
    const lowerCapability = capability.toLowerCase();
    
    // Simple keyword matching - could be enhanced with NLP
    return lowerMessage.includes(lowerCapability) || 
           lowerCapability.includes(lowerMessage.split(' ')[0]);
  }

  /**
   * Update provider availability
   */
  setProviderAvailability(provider: UniversalProviderType, available: boolean): void {
    this.providers.set(provider, available);
  }

  /**
   * Get available providers
   */
  getAvailableProviders(): UniversalProviderType[] {
    return Array.from(this.providers.entries())
      .filter(([_, available]) => available)
      .map(([provider, _]) => provider);
  }

  /**
   * Advanced algorithm: Multi-criteria decision analysis
   */
  private selectByMCDA(request: UniversalRoutingRequest): UniversalModelSelection {
    const candidates = this.filterCandidates(request);
    
    if (candidates.length === 0) {
      throw new Error("No suitable models found");
    }

    // Define criteria weights based on request priorities  
    const weights = {
      cost: request.requirements.priority === "cost" ? 0.4 : 0.2,
      speed: request.requirements.priority === "speed" ? 0.4 : 0.2,
      quality: request.requirements.priority === "quality" ? 0.4 : 0.25,
      reliability: 0.15,
      privacy: request.requirements.privacyLevel === "private" ? 0.3 : 0.1,
      contextFit: 0.1
    };

    // Normalize weights to sum to 1
    const totalWeight = Object.values(weights).reduce((a, b) => a + b, 0);
    Object.keys(weights).forEach(key => {
      (weights as any)[key] = (weights as any)[key] / totalWeight;
    });

    // Score each candidate
    const scoredCandidates = candidates.map(model => {
      const scores = {
        cost: this.normalizeCostScore(model, request),
        speed: this.normalizeSpeedScore(model),
        quality: this.getModelQuality(model),
        reliability: model.performanceMetrics.reliabilityScore,
        privacy: this.getPrivacyScore(model),
        contextFit: this.getContextFitScore(model, request)
      };

      const totalScore = Object.entries(scores).reduce((total, [criterion, score]) => {
        return total + score * (weights as any)[criterion];
      }, 0);

      return {
        model,
        score: totalScore,
        breakdown: scores
      };
    });

    // Select best candidate
    const best = scoredCandidates.reduce((max, candidate) => 
      candidate.score > max.score ? candidate : max
    );

    return {
      provider: best.model.provider,
      modelId: best.model.id,
      modelName: best.model.displayName,
      reason: `MCDA selection (score: ${best.score.toFixed(2)})`,
      confidence: Math.min(best.score, 0.95),
      estimatedCost: this.estimateCost(best.model, request),
      estimatedLatency: best.model.performanceMetrics.avgLatency,
      metadata: {
        algorithm: "multi-criteria-decision-analysis",
        scoreBreakdown: best.breakdown,
        weights
      }
    };
  }

  /**
   * Advanced algorithm: Learning-based selection
   */
  private selectByLearning(request: UniversalRoutingRequest): UniversalModelSelection {
    // This would integrate with usage history and performance feedback
    // For now, fallback to intelligent selection with enhanced scoring
    return this.selectIntelligently(request);
  }

  /**
   * Advanced algorithm: Context-aware selection
   */
  private selectByContext(request: UniversalRoutingRequest): UniversalModelSelection {
    const candidates = this.filterCandidates(request);
    
    if (candidates.length === 0) {
      throw new Error("No suitable models found");
    }

    // Analyze message for context clues
    const contextSignals = this.analyzeContextSignals(request.message);
    
    // Score based on context fit
    const scoredCandidates = candidates.map(model => {
      let score = 50; // Base score
      
      // Domain expertise matching
      if (contextSignals.domain) {
        if (model.bestFor.some(use => use.includes(contextSignals.domain!))) {
          score += 25;
        }
      }
      
      // Complexity matching
      if (contextSignals.complexity === "high" && model.capabilities.some(c => c.level === "expert")) {
        score += 20;
      } else if (contextSignals.complexity === "low" && model.provider === "ollama") {
        score += 15; // Prefer local for simple tasks
      }
      
      // Real-time requirements
      if (contextSignals.realTime && model.performanceMetrics.tokensPerSecond > 100) {
        score += 15;
      }
      
      // Privacy requirements
      if (contextSignals.sensitive && model.privacyLevel === "private") {
        score += 30;
      }

      return { model, score };
    });

    const best = scoredCandidates.reduce((max, candidate) => 
      candidate.score > max.score ? candidate : max
    );

    return {
      provider: best.model.provider,
      modelId: best.model.id,
      modelName: best.model.displayName,
      reason: `Context-aware selection (${contextSignals.primarySignal})`,
      confidence: Math.min(best.score / 100, 0.95),
      estimatedCost: this.estimateCost(best.model, request),
      estimatedLatency: best.model.performanceMetrics.avgLatency,
      metadata: {
        algorithm: "context-aware",
        contextSignals,
        score: best.score
      }
    };
  }


  /**
   * Enhanced model selection with ensemble methods
   */
  async selectModelEnsemble(request: UniversalRoutingRequest): Promise<UniversalModelSelection[]> {
    const strategies: RoutingStrategy[] = ["intelligent", "cost-optimized", "speed-optimized"];
    const selections: UniversalModelSelection[] = [];

    for (const strategy of strategies) {
      try {
        const tempRouter = new UniversalModelRouter(strategy, this.fallbackChain);
        tempRouter.models = this.models;
        tempRouter.providers = this.providers;
        
        const selection = tempRouter.selectModel(request);
        selections.push({
          ...selection,
          metadata: { ...selection.metadata, strategy }
        });
      } catch (error) {
        // Skip failed strategies
      }
    }

    return selections;
  }

  /**
   * Dynamic strategy adjustment based on context
   */
  private adjustStrategyForContext(
    baseStrategy: RoutingStrategy, 
    contextSignals: ReturnType<typeof this.analyzeContextSignals>
  ): RoutingStrategy {
    // Override strategy based on context
    if (contextSignals.sensitive) return "privacy-first";
    if (contextSignals.realTime) return "speed-optimized";
    if (contextSignals.complexity === "high") return "quality-first";
    if (contextSignals.complexity === "low") return "cost-optimized";
    
    return baseStrategy;
  }

  /**
   * Normalize cost score (0-1, higher is better)
   */
  private normalizeCostScore(model: UniversalModelConfig, request: UniversalRoutingRequest): number {
    const cost = this.estimateCost(model, request);
    if (cost === 0) return 1.0; // Free models get perfect score
    
    // Use logarithmic scale for cost normalization
    const maxCost = 0.1; // $0.10 per request as reference point
    return Math.max(0, 1 - (Math.log(cost + 0.001) / Math.log(maxCost + 0.001)));
  }

  /**
   * Normalize speed score (0-1, higher is better)
   */
  private normalizeSpeedScore(model: UniversalModelConfig): number {
    const tokensPerSec = model.performanceMetrics.tokensPerSecond;
    const maxSpeed = 1500; // Groq's max speed as reference
    return Math.min(tokensPerSec / maxSpeed, 1.0);
  }

  /**
   * Get privacy score (0-1, higher is better for privacy)
   */
  private getPrivacyScore(model: UniversalModelConfig): number {
    switch (model.privacyLevel) {
      case "private": return 1.0;
      case "public": return 0.3;
      default: return 0.5;
    }
  }

  /**
   * Get context fit score based on message length and model context window
   */
  private getContextFitScore(model: UniversalModelConfig, request: UniversalRoutingRequest): number {
    const estimatedTokens = request.message.length / 4; // Rough estimation
    const contextWindow = model.contextWindow;
    
    if (estimatedTokens > contextWindow) return 0; // Cannot fit
    
    const utilization = estimatedTokens / contextWindow;
    
    // Optimal utilization is around 30-70%
    if (utilization >= 0.3 && utilization <= 0.7) return 1.0;
    if (utilization < 0.3) return 0.8; // Underutilized but fine
    return Math.max(0, 1 - (utilization - 0.7) * 2); // Penalize high utilization
  }

  /**
   * Analyze message for context signals
   */
  private analyzeContextSignals(message: string): {
    domain?: string;
    complexity: "low" | "medium" | "high";
    realTime: boolean;
    sensitive: boolean;
    primarySignal: string;
  } {
    const lowerMessage = message.toLowerCase();
    
    // Domain detection
    let domain: string | undefined;
    if (lowerMessage.includes("code") || lowerMessage.includes("programming")) {
      domain = "code";
    } else if (lowerMessage.includes("image") || lowerMessage.includes("visual")) {
      domain = "image";
    } else if (lowerMessage.includes("search") || lowerMessage.includes("research")) {
      domain = "search";
    } else if (lowerMessage.includes("creative") || lowerMessage.includes("story")) {
      domain = "creative";
    }

    // Complexity detection
    let complexity: "low" | "medium" | "high" = "medium";
    if (lowerMessage.includes("simple") || lowerMessage.includes("quick") || lowerMessage.length < 50) {
      complexity = "low";
    } else if (lowerMessage.includes("complex") || lowerMessage.includes("analyze") || lowerMessage.includes("design")) {
      complexity = "high";
    }

    // Real-time detection
    const realTime = lowerMessage.includes("real-time") || 
                    lowerMessage.includes("live") || 
                    lowerMessage.includes("current") ||
                    lowerMessage.includes("latest");

    // Sensitivity detection
    const sensitive = lowerMessage.includes("private") || 
                     lowerMessage.includes("confidential") || 
                     lowerMessage.includes("secure") ||
                     lowerMessage.includes("local");

    const primarySignal = domain || `${complexity} complexity task`;

    return {
      domain,
      complexity,
      realTime,
      sensitive,
      primarySignal
    };
  }
}