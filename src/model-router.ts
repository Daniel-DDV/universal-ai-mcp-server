import { ModelSelectionResult, MODEL_CONFIGS } from "./types.js";

// Keywords that indicate complex reasoning is needed
const REASONING_INDICATORS = [
  // Analysis and problem-solving
  "analyze", "analysis", "reasoning", "step by step", "step-by-step",
  "complex", "mathematical", "proof", "logic", "algorithm",
  "debug", "debugging", "technical analysis", "deep dive",
  "investigate", "systematic", "comprehensive", "thorough",
  
  // Code-related complex tasks
  "refactor", "architecture", "design pattern", "optimize performance",
  "security audit", "code review", "test coverage", "integration",
  
  // Planning and strategy
  "strategy", "plan", "roadmap", "framework", "methodology",
  "evaluate", "compare", "trade-off", "decision",
  
  // Academic and research
  "research", "hypothesis", "theory", "scientific",
  "dissertation", "thesis", "academic", "scholarly"
];

// Keywords that indicate creative or conversational tasks
const CHAT_INDICATORS = [
  // Creative tasks
  "write", "creative", "story", "poem", "script", "dialogue",
  "brainstorm", "ideas", "suggest", "draft", "compose",
  
  // Conversational
  "chat", "talk", "discuss", "conversation", "explain simply",
  "eli5", "explain like", "casual", "friendly",
  
  // Quick tasks
  "quick", "simple", "basic", "summary", "brief",
  "list", "enumerate", "name", "what is", "define",
  
  // Content generation
  "email", "letter", "blog", "article", "post",
  "marketing", "copy", "advertisement", "social media"
];

// Task complexity scoring
interface ComplexityScore {
  reasoning: number;
  creativity: number;
  technical: number;
  conversational: number;
}

export class ModelRouter {
  private defaultChatModel: string;
  private defaultReasoningModel: string;
  private enableRouting: boolean;

  constructor(
    defaultChatModel: string = "gpt-5-chat",
    defaultReasoningModel: string = "gpt-5",
    enableRouting: boolean = true
  ) {
    this.defaultChatModel = defaultChatModel;
    this.defaultReasoningModel = defaultReasoningModel;
    this.enableRouting = enableRouting;
  }

  /**
   * Automatically select the best model based on the input
   */
  selectModel(
    message: string,
    preferredModel?: string,
    forceModel?: string,
    context?: Record<string, any>
  ): ModelSelectionResult {
    // If force model is specified, use it
    if (forceModel && MODEL_CONFIGS[forceModel]) {
      return {
        selectedModel: forceModel,
        reason: "Forced model selection",
        confidence: 1.0
      };
    }

    // If routing is disabled, use preferred or default
    if (!this.enableRouting) {
      const model = preferredModel || this.defaultChatModel;
      return {
        selectedModel: model,
        reason: "Automatic routing disabled",
        confidence: 1.0
      };
    }

    // Calculate complexity scores
    const scores = this.calculateComplexityScores(message, context);
    
    // Determine the best model based on scores
    const result = this.determineModelFromScores(scores, preferredModel);
    
    return result;
  }

  /**
   * Calculate complexity scores for different aspects
   */
  private calculateComplexityScores(
    message: string,
    context?: Record<string, any>
  ): ComplexityScore {
    const lowerMessage = message.toLowerCase();
    const wordCount = message.split(/\s+/).length;
    
    let scores: ComplexityScore = {
      reasoning: 0,
      creativity: 0,
      technical: 0,
      conversational: 0
    };

    // Check for reasoning indicators
    for (const indicator of REASONING_INDICATORS) {
      if (lowerMessage.includes(indicator)) {
        scores.reasoning += 2;
        scores.technical += 1;
      }
    }

    // Check for chat/creative indicators
    for (const indicator of CHAT_INDICATORS) {
      if (lowerMessage.includes(indicator)) {
        scores.conversational += 2;
        scores.creativity += 1;
      }
    }

    // Analyze message length and structure
    if (wordCount > 100) {
      scores.reasoning += 1; // Longer messages often need deeper analysis
    }
    if (wordCount < 20) {
      scores.conversational += 1; // Short messages are often conversational
    }

    // Check for code blocks
    if (message.includes("```") || message.includes("function") || message.includes("class")) {
      scores.technical += 3;
      scores.reasoning += 2;
    }

    // Check for questions vs statements
    if (message.includes("?")) {
      const questionCount = (message.match(/\?/g) || []).length;
      if (questionCount === 1 && wordCount < 30) {
        scores.conversational += 2; // Simple question
      } else if (questionCount > 2) {
        scores.reasoning += 2; // Multiple complex questions
      }
    }

    // Check for lists or structured content
    if (message.includes("\n-") || message.includes("\n*") || message.includes("\n1.")) {
      scores.reasoning += 1;
      scores.technical += 1;
    }

    // Context-based adjustments
    if (context) {
      if (context.previousModel === "gpt-5") {
        scores.reasoning += 1; // Continuation bonus
      }
      if (context.sessionType === "coding") {
        scores.technical += 2;
        scores.reasoning += 1;
      }
      if (context.sessionType === "creative") {
        scores.creativity += 2;
        scores.conversational += 1;
      }
    }

    // Normalize scores (0-10 scale)
    const maxScore = Math.max(
      scores.reasoning,
      scores.creativity,
      scores.technical,
      scores.conversational,
      1
    );
    
    if (maxScore > 10) {
      const scale = 10 / maxScore;
      scores.reasoning *= scale;
      scores.creativity *= scale;
      scores.technical *= scale;
      scores.conversational *= scale;
    }

    return scores;
  }

  /**
   * Determine the best model based on complexity scores
   */
  private determineModelFromScores(
    scores: ComplexityScore,
    preferredModel?: string
  ): ModelSelectionResult {
    const totalReasoningScore = scores.reasoning + scores.technical;
    const totalChatScore = scores.conversational + scores.creativity;
    
    // Calculate confidence based on score difference
    const scoreDifference = Math.abs(totalReasoningScore - totalChatScore);
    const maxScore = Math.max(totalReasoningScore, totalChatScore, 1);
    const confidence = Math.min(0.5 + (scoreDifference / maxScore) * 0.5, 1.0);

    // Strong reasoning indicators
    if (totalReasoningScore > 8 || (totalReasoningScore > 5 && totalReasoningScore > totalChatScore * 1.5)) {
      return {
        selectedModel: this.defaultReasoningModel,
        reason: `High complexity detected (reasoning: ${totalReasoningScore.toFixed(1)}, chat: ${totalChatScore.toFixed(1)})`,
        confidence
      };
    }

    // Strong chat indicators
    if (totalChatScore > 6 || (totalChatScore > 3 && totalChatScore > totalReasoningScore * 1.5)) {
      return {
        selectedModel: this.defaultChatModel,
        reason: `Conversational/creative task detected (chat: ${totalChatScore.toFixed(1)}, reasoning: ${totalReasoningScore.toFixed(1)})`,
        confidence
      };
    }

    // Edge cases and defaults
    if (preferredModel && MODEL_CONFIGS[preferredModel]) {
      return {
        selectedModel: preferredModel,
        reason: `Using preferred model (scores balanced: reasoning ${totalReasoningScore.toFixed(1)}, chat ${totalChatScore.toFixed(1)})`,
        confidence: confidence * 0.8
      };
    }

    // Default to chat model for balanced or unclear cases
    return {
      selectedModel: this.defaultChatModel,
      reason: `Default selection for balanced task (reasoning: ${totalReasoningScore.toFixed(1)}, chat: ${totalChatScore.toFixed(1)})`,
      confidence: confidence * 0.6
    };
  }

  /**
   * Get model recommendation with explanation
   */
  explainModelSelection(
    message: string,
    context?: Record<string, any>
  ): string {
    const result = this.selectModel(message, undefined, undefined, context);
    const config = MODEL_CONFIGS[result.selectedModel];
    
    return `Model: ${result.selectedModel}
Reason: ${result.reason}
Confidence: ${(result.confidence * 100).toFixed(0)}%
Best for: ${config.bestFor.join(", ")}
Context window: ${config.contextWindow.toLocaleString()} tokens`;
  }

  /**
   * Validate if a model supports specific parameters
   */
  validateParameters(model: string, params: Record<string, any>): {
    valid: boolean;
    unsupported: string[];
    warnings: string[];
  } {
    const config = MODEL_CONFIGS[model];
    if (!config) {
      return {
        valid: false,
        unsupported: [],
        warnings: [`Unknown model: ${model}`]
      };
    }

    const unsupported: string[] = [];
    const warnings: string[] = [];

    for (const [key, value] of Object.entries(params)) {
      if (!config.supportedParams.includes(key) && 
          !["message", "query", "systemPrompt", "maxTokens", "stream"].includes(key)) {
        unsupported.push(key);
      }

      // Parameter-specific validations
      if (key === "temperature" && config.type === "chat") {
        if (typeof value === "number" && (value < 0 || value > 2)) {
          warnings.push(`Temperature ${value} is outside recommended range (0-2)`);
        }
      }

      if (key === "reasoning_effort" && config.type === "reasoning") {
        if (!["minimal", "low", "medium", "high"].includes(value as string)) {
          warnings.push(`Invalid reasoning_effort: ${value}`);
        }
      }
    }

    return {
      valid: unsupported.length === 0,
      unsupported,
      warnings
    };
  }

  /**
   * Get optimal parameters for a specific use case
   */
  getOptimalParameters(useCase: string, model?: string): Record<string, any> {
    const selectedModel = model || this.defaultChatModel;
    const config = MODEL_CONFIGS[selectedModel];
    
    const baseParams = { ...config.defaultParams };

    // Use case specific optimizations
    const useCaseParams: Record<string, Record<string, any>> = {
      "code-generation": {
        temperature: 0.2,
        reasoning_effort: "high",
        verbosity: "high"
      },
      "code-review": {
        temperature: 0.1,
        reasoning_effort: "high",
        verbosity: "high"
      },
      "creative-writing": {
        temperature: 0.9,
        top_p: 0.95,
        presence_penalty: 0.3,
        frequency_penalty: 0.3
      },
      "technical-docs": {
        temperature: 0.3,
        reasoning_effort: "medium",
        verbosity: "medium"
      },
      "brainstorming": {
        temperature: 1.0,
        top_p: 0.95,
        presence_penalty: 0.5
      },
      "precise-qa": {
        temperature: 0.0,
        reasoning_effort: "medium",
        verbosity: "low"
      },
      "casual-chat": {
        temperature: 0.7,
        top_p: 0.9
      }
    };

    const specificParams = useCaseParams[useCase] || {};
    
    // Filter params based on model support
    const finalParams: Record<string, any> = {};
    for (const [key, value] of Object.entries({ ...baseParams, ...specificParams })) {
      if (config.supportedParams.includes(key)) {
        finalParams[key] = value;
      }
    }

    return finalParams;
  }
}