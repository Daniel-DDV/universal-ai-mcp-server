import { BaseProvider } from "./base-provider.js";
import {
  UniversalModelConfig,
  UniversalAIResponse,
  ChatCompletionMessageParam,
  ModelCapability,
  TokenCost,
  PerformanceMetrics,
  BenchmarkScores,
  ModelHealth
} from "../universal-types.js";

/**
 * Ollama Local Models Provider Implementation
 * Provides complete privacy with local inference
 */
export class OllamaProvider extends BaseProvider {
  private ollamaHost: string;
  private autoInstall: boolean;

  constructor(
    host: string = "http://localhost:11434",
    autoInstall: boolean = true
  ) {
    super("ollama", host, ""); // No API key needed for local
    this.ollamaHost = host;
    this.autoInstall = autoInstall;
  }

  /**
   * Initialize Ollama models
   */
  async initialize(): Promise<void> {
    try {
      // Check if Ollama is running
      const health = await this.checkHealth("test");
      if (health.status !== "healthy") {
        throw new Error("Ollama service not available");
      }

      // Get available models
      const availableModels = await this.getAvailableModels();
      
      // Define popular local models with their configurations
      const modelConfigs = this.getModelConfigurations();
      
      // Only register models that are available locally
      for (const [modelId, config] of Object.entries(modelConfigs)) {
        if (availableModels.includes(modelId) || this.autoInstall) {
          this.models.set(modelId, config);
        }
      }

      // If auto-install is enabled and no models available, suggest popular ones
      if (this.models.size === 0 && this.autoInstall) {
        console.log("No Ollama models found. Consider installing: llama3.2, codellama, mistral");
      }

    } catch (error) {
      throw this.buildError(
        `Failed to initialize Ollama: ${error}`,
        "INIT_ERROR",
        500,
        error
      );
    }
  }

  /**
   * Get available local models
   */
  private async getAvailableModels(): Promise<string[]> {
    try {
      const response = await fetch(`${this.ollamaHost}/api/tags`);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      
      const data = await response.json() as any;
      return (data.models || []).map((model: any) => model.name);
    } catch (error) {
      return [];
    }
  }

  /**
   * Define model configurations for popular Ollama models
   */
  private getModelConfigurations(): Record<string, UniversalModelConfig> {
    return {
      "llama3.2": {
        id: "llama3.2",
        displayName: "Llama 3.2 (Local)",
        provider: "ollama",
        contextWindow: 131072,
        maxOutputTokens: 4096,
        supportedParams: [
          "temperature", "top_p", "max_tokens", "stream",
          "presence_penalty", "frequency_penalty", "stop"
        ],
        defaultParams: {
          temperature: 0.7,
          top_p: 0.9
        },
        capabilities: [
          { type: "text", level: "advanced" },
          { type: "reasoning", level: "basic" },
          { type: "code", level: "advanced" }
        ],
        useCases: ["chat", "code", "reasoning", "creative"],
        costPerMillionTokens: {
          input: 0.0,
          output: 0.0,
          currency: "USD"
        },
        performanceMetrics: {
          avgLatency: 1.5,
          tokensPerSecond: 80,
          firstTokenLatency: 0.8,
          reliabilityScore: 0.99,
          successRate: 0.99
        },
        description: "Meta's Llama 3.2 running locally for complete privacy",
        bestFor: [
          "private-conversations", "local-development", "offline-work",
          "sensitive-data", "custom-fine-tuning"
        ],
        limitations: ["Requires local GPU/CPU", "Model download required"],
        supportsStreaming: true,
        supportsFunctionCalling: false,
        privacyLevel: "private"
      },

      "codellama": {
        id: "codellama",
        displayName: "Code Llama (Local)",
        provider: "ollama",
        contextWindow: 16384,
        maxOutputTokens: 4096,
        supportedParams: [
          "temperature", "top_p", "max_tokens", "stream", "stop"
        ],
        defaultParams: {
          temperature: 0.1,
          top_p: 0.9
        },
        capabilities: [
          { type: "code", level: "expert" },
          { type: "text", level: "basic" }
        ],
        useCases: ["code"],
        costPerMillionTokens: {
          input: 0.0,
          output: 0.0,
          currency: "USD"
        },
        performanceMetrics: {
          avgLatency: 1.2,
          tokensPerSecond: 90,
          firstTokenLatency: 0.6,
          reliabilityScore: 0.99,
          successRate: 0.99
        },
        description: "Specialized code generation model running locally",
        bestFor: [
          "code-generation", "code-completion", "debugging",
          "code-review", "private-development"
        ],
        limitations: ["Code-focused only", "Requires model download"],
        supportsStreaming: true,
        supportsFunctionCalling: false,
        privacyLevel: "private"
      },

      "mistral": {
        id: "mistral",
        displayName: "Mistral 7B (Local)",
        provider: "ollama",
        contextWindow: 32768,
        maxOutputTokens: 4096,
        supportedParams: [
          "temperature", "top_p", "max_tokens", "stream",
          "presence_penalty", "frequency_penalty"
        ],
        defaultParams: {
          temperature: 0.7,
          top_p: 0.9
        },
        capabilities: [
          { type: "text", level: "advanced" },
          { type: "reasoning", level: "basic" },
          { type: "text", level: "advanced" }
        ],
        useCases: ["chat", "reasoning", "creative", "translation"],
        costPerMillionTokens: {
          input: 0.0,
          output: 0.0,
          currency: "USD"
        },
        performanceMetrics: {
          avgLatency: 1.0,
          tokensPerSecond: 100,
          firstTokenLatency: 0.5,
          reliabilityScore: 0.99,
          successRate: 0.99
        },
        description: "Efficient 7B parameter model with excellent multilingual support",
        bestFor: [
          "efficient-chat", "multilingual-tasks", "resource-constrained",
          "private-conversations", "batch-processing"
        ],
        limitations: ["Smaller parameter count", "Limited reasoning"],
        supportsStreaming: true,
        supportsFunctionCalling: false,
        privacyLevel: "private"
      },

      "qwen2.5": {
        id: "qwen2.5",
        displayName: "Qwen 2.5 (Local)",
        provider: "ollama",
        contextWindow: 131072,
        maxOutputTokens: 8192,
        supportedParams: [
          "temperature", "top_p", "max_tokens", "stream", "stop"
        ],
        defaultParams: {
          temperature: 0.7,
          top_p: 0.8
        },
        capabilities: [
          { type: "text", level: "expert" },
          { type: "reasoning", level: "advanced" },
          { type: "code", level: "expert" },
          { type: "text", level: "expert" }
        ],
        useCases: ["chat", "code", "reasoning", "creative", "translation"],
        costPerMillionTokens: {
          input: 0.0,
          output: 0.0,
          currency: "USD"
        },
        performanceMetrics: {
          avgLatency: 2.0,
          tokensPerSecond: 70,
          firstTokenLatency: 1.0,
          reliabilityScore: 0.98,
          successRate: 0.99
        },
        description: "Alibaba's advanced model with excellent code and reasoning capabilities",
        bestFor: [
          "complex-reasoning", "multilingual-code", "technical-writing",
          "private-research", "advanced-analysis"
        ],
        limitations: ["Higher resource requirements", "Larger model size"],
        supportsStreaming: true,
        supportsFunctionCalling: false,
        privacyLevel: "private"
      }
    };
  }

  /**
   * Send chat completion request to Ollama
   */
  async chat(params: {
    model: string;
    messages: ChatCompletionMessageParam[];
    temperature?: number;
    maxTokens?: number;
    stream?: boolean;
    [key: string]: any;
  }): Promise<UniversalAIResponse> {
    const model = this.getModel(params.model);
    if (!model) {
      // Try to install the model if auto-install is enabled
      if (this.autoInstall) {
        await this.installModel(params.model);
        // Re-initialize to update model registry
        await this.initialize();
      } else {
        throw this.buildError(`Model ${params.model} not found`, "MODEL_NOT_FOUND", 404);
      }
    }

    const startTime = Date.now();

    try {
      const requestBody = {
        model: params.model,
        messages: this.formatMessages(params.messages),
        stream: params.stream ?? false,
        options: {
          temperature: params.temperature ?? model?.defaultParams?.temperature ?? 0.7,
          top_p: params.top_p ?? 0.9,
          num_predict: params.maxTokens ?? 4096
        }
      };

      // Add other supported parameters
      if (params.presencePenalty !== undefined) {
        (requestBody.options as any).presence_penalty = params.presencePenalty;
      }
      if (params.frequencyPenalty !== undefined) {
        (requestBody.options as any).frequency_penalty = params.frequencyPenalty;
      }
      if (params.stop !== undefined) {
        (requestBody.options as any).stop = params.stop;
      }

      const response = await fetch(`${this.ollamaHost}/api/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(requestBody)
      });

      if (!response.ok) {
        const error = await response.text();
        throw this.buildError(
          `Ollama API error: ${error}`,
          "API_ERROR",
          response.status,
          error
        );
      }

      const data = await response.json();
      const latency = (Date.now() - startTime) / 1000;
      
      this.trackSuccess(latency);
      
      return this.parseResponse(data, params.model);
      
    } catch (error) {
      this.trackError(error as Error);
      
      if (error instanceof Error && (error as any).provider === "ollama") {
        throw error;
      }
      
      throw this.buildError(
        `Failed to call Ollama API: ${error}`,
        "REQUEST_FAILED",
        500,
        error
      );
    }
  }

  /**
   * Install a model if not available
   */
  private async installModel(modelName: string): Promise<void> {
    try {
      console.log(`Installing Ollama model: ${modelName}...`);
      
      const response = await fetch(`${this.ollamaHost}/api/pull`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ name: modelName })
      });

      if (!response.ok) {
        throw new Error(`Failed to install model: ${response.statusText}`);
      }

      console.log(`Model ${modelName} installed successfully`);
    } catch (error) {
      throw this.buildError(
        `Failed to install Ollama model ${modelName}: ${error}`,
        "INSTALL_ERROR",
        500,
        error
      );
    }
  }


  /**
   * Check Ollama service health
   */
  async checkHealth(modelId: string): Promise<ModelHealth> {
    try {
      const response = await fetch(`${this.ollamaHost}/api/version`);
      if (!response.ok) {
        return {
          provider: "ollama",
          model: modelId,
          status: "unavailable",
          lastChecked: new Date(),
          successRate: 0,
          avgLatency: 0,
          recentErrors: [{
            timestamp: new Date(),
            error: `HTTP ${response.status}`
          }]
        };
      }
      
      const versionData = await response.json() as any;
      const startTime = Date.now();
      
      // Test model availability
      const modelResponse = await fetch(`${this.ollamaHost}/api/tags`);
      const latency = (Date.now() - startTime) / 1000;
      
      return {
        provider: "ollama",
        model: modelId,
        status: modelResponse.ok ? "healthy" : "unavailable",
        lastChecked: new Date(),
        successRate: modelResponse.ok ? 1.0 : 0.0,
        avgLatency: latency
      };
    } catch (error) {
      return {
        provider: "ollama",
        model: modelId,
        status: "unavailable",
        lastChecked: new Date(),
        successRate: 0,
        avgLatency: 0,
        recentErrors: [{
          timestamp: new Date(),
          error: error instanceof Error ? error.message : String(error)
        }]
      };
    }
  }

  /**
   * Format messages for Ollama API
   */
  protected formatMessages(messages: ChatCompletionMessageParam[]): any[] {
    return messages.map(msg => {
      if (typeof msg.content === "string") {
        return {
          role: msg.role,
          content: msg.content
        };
      }
      
      // Handle multimodal content - extract text for now
      // TODO: Add image support when Ollama supports it
      if (Array.isArray(msg.content)) {
        const textContent = msg.content
          .filter(item => item.type === "text")
          .map(item => item.text)
          .join(" ");
        
        return {
          role: msg.role,
          content: textContent
        };
      }
      
      return {
        role: msg.role,
        content: String(msg.content)
      };
    });
  }

  /**
   * Parse Ollama response to universal format
   */
  protected parseResponse(response: any, model: string): UniversalAIResponse {
    if (response.message && response.message.content) {
      return {
        content: response.message.content,
        provider: "ollama",
        model: model,
        usage: response.eval_count ? {
          promptTokens: response.prompt_eval_count || 0,
          completionTokens: response.eval_count || 0,
          totalTokens: (response.prompt_eval_count || 0) + (response.eval_count || 0),
          cost: 0 // Local models are free
        } : undefined,
        metadata: {
          finishReason: response.done ? "stop" : "length",
          evalDuration: response.eval_duration,
          loadDuration: response.load_duration,
          promptEvalDuration: response.prompt_eval_duration
        }
      };
    }
    
    throw this.buildError(
      "Invalid response format from Ollama",
      "PARSE_ERROR",
      500,
      response
    );
  }

  /**
   * Pull/install a new model
   */
  async pullModel(modelName: string): Promise<void> {
    return this.installModel(modelName);
  }

  /**
   * Remove a model from local storage
   */
  async removeModel(modelName: string): Promise<void> {
    try {
      const response = await fetch(`${this.ollamaHost}/api/delete`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ name: modelName })
      });

      if (!response.ok) {
        throw new Error(`Failed to remove model: ${response.statusText}`);
      }

      // Remove from registry
      this.models.delete(modelName);
      
    } catch (error) {
      throw this.buildError(
        `Failed to remove Ollama model ${modelName}: ${error}`,
        "REMOVE_ERROR",
        500,
        error
      );
    }
  }

  /**
   * Override validateAuth - no auth needed for local
   */
  protected validateAuth(): void {
    // Local Ollama doesn't require authentication
    return;
  }

  /**
   * Override estimateCost - local models are free
   */
  estimateCost(
    model: string,
    inputTokens: number,
    outputTokens: number
  ): number {
    return 0; // Local models are always free
  }
}