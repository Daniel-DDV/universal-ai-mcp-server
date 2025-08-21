import { BaseProvider } from "./base-provider.js";
import {
  UniversalModelConfig,
  UniversalAIResponse,
  ChatCompletionMessageParam,
  ModelCapability,
  TokenCost,
  PerformanceMetrics,
  BenchmarkScores
} from "../universal-types.js";

/**
 * xAI Grok Provider Implementation
 */
export class XAIProvider extends BaseProvider {
  private enableLiveSearch: boolean;
  private searchDepth: "basic" | "deep";

  constructor(
    apiKey: string,
    baseUrl: string = "https://api.x.ai/v1",
    enableLiveSearch: boolean = true,
    searchDepth: "basic" | "deep" = "basic"
  ) {
    super("xai", baseUrl, apiKey);
    this.enableLiveSearch = enableLiveSearch;
    this.searchDepth = searchDepth;
  }

  /**
   * Initialize xAI models
   */
  async initialize(): Promise<void> {
    this.validateAuth();

    // Define Grok-4 model
    const grok4: UniversalModelConfig = {
      id: "grok-4",
      displayName: "Grok 4",
      provider: "xai",
      contextWindow: 128000,
      maxOutputTokens: 32768,
      supportedParams: [
        "temperature", "top_p", "max_tokens", "stream",
        "presence_penalty", "frequency_penalty", "stop",
        "enable_search", "search_depth"
      ],
      defaultParams: {
        temperature: 0.7,
        top_p: 1.0,
        enable_search: this.enableLiveSearch
      },
      capabilities: [
        { type: "text", level: "expert" },
        { type: "reasoning", level: "expert" },
        { type: "code", level: "advanced" },
        { type: "search", level: "expert", details: "Real-time X/web search" },
        { type: "function_calling", level: "advanced" }
      ],
      useCases: ["reasoning", "research", "analysis", "code", "chat"],
      costPerMillionTokens: {
        input: 3.0,
        output: 15.0,
        currency: "USD"
      },
      performanceMetrics: {
        avgLatency: 2.5,
        tokensPerSecond: 45,
        firstTokenLatency: 1.2,
        reliabilityScore: 0.94,
        successRate: 0.96
      },
      benchmarkScores: {
        humanitysLastExam: 44.4,
        gpqa: 72.1,
        mmlu: 85.2,
        humanEval: 78.3
      },
      description: "Most advanced Grok model with superior reasoning and real-time search",
      bestFor: [
        "complex-reasoning", "academic-research", "real-time-information",
        "technical-analysis", "code-generation", "fact-checking"
      ],
      limitations: ["Higher cost for output tokens"],
      supportsStreaming: true,
      supportsFunctionCalling: true,
      privacyLevel: "public"
    };

    // Define Grok-3-Mini model
    const grok3Mini: UniversalModelConfig = {
      id: "grok-3-mini",
      displayName: "Grok 3 Mini",
      provider: "xai",
      contextWindow: 32768,
      maxOutputTokens: 8192,
      supportedParams: [
        "temperature", "top_p", "max_tokens", "stream",
        "presence_penalty", "frequency_penalty", "stop"
      ],
      defaultParams: {
        temperature: 0.7,
        top_p: 1.0
      },
      capabilities: [
        { type: "text", level: "advanced" },
        { type: "code", level: "basic" },
        { type: "reasoning", level: "basic" }
      ],
      useCases: ["chat", "creative", "summarization", "translation"],
      costPerMillionTokens: {
        input: 0.3,
        output: 0.5,
        currency: "USD"
      },
      performanceMetrics: {
        avgLatency: 0.8,
        tokensPerSecond: 120,
        firstTokenLatency: 0.3,
        reliabilityScore: 0.97,
        successRate: 0.98
      },
      benchmarkScores: {
        mmlu: 68.5,
        humanEval: 52.1
      },
      description: "Ultra budget-friendly model for basic tasks",
      bestFor: [
        "simple-chat", "quick-responses", "cost-sensitive-operations",
        "high-volume-tasks", "basic-summarization"
      ],
      limitations: ["Limited reasoning", "Smaller context window"],
      supportsStreaming: true,
      supportsFunctionCalling: false,
      privacyLevel: "public"
    };

    // Define Grok-2-Image model
    const grok2Image: UniversalModelConfig = {
      id: "grok-2-image",
      displayName: "Grok 2 Image",
      provider: "xai",
      contextWindow: 16384,
      maxOutputTokens: 1024,
      supportedParams: [
        "prompt", "size", "quality", "style", "n"
      ],
      defaultParams: {
        size: "1024x1024",
        quality: "standard",
        n: 1
      },
      capabilities: [
        { type: "image", level: "advanced", details: "Image generation" }
      ],
      useCases: ["creative"],
      costPerMillionTokens: {
        input: 5.0,
        output: 5.0,
        currency: "USD"
      },
      performanceMetrics: {
        avgLatency: 8.0,
        tokensPerSecond: 0,
        reliabilityScore: 0.92,
        successRate: 0.94
      },
      description: "Image generation model",
      bestFor: ["image-creation", "visual-content", "creative-projects"],
      limitations: ["Only generates images", "Longer latency"],
      supportsStreaming: false,
      supportsFunctionCalling: false,
      privacyLevel: "public"
    };

    // Add models to registry
    this.models.set("grok-4", grok4);
    this.models.set("grok-3-mini", grok3Mini);
    this.models.set("grok-2-image", grok2Image);
  }

  /**
   * Send chat completion request to xAI
   */
  async chat(params: {
    model: string;
    messages: ChatCompletionMessageParam[];
    temperature?: number;
    maxTokens?: number;
    stream?: boolean;
    enableSearch?: boolean;
    searchDepth?: string;
    [key: string]: any;
  }): Promise<UniversalAIResponse> {
    this.validateAuth();
    
    const model = this.getModel(params.model);
    if (!model) {
      throw this.buildError(`Model ${params.model} not found`, "MODEL_NOT_FOUND", 404);
    }

    const startTime = Date.now();

    try {
      const requestBody = {
        model: params.model,
        messages: this.formatMessages(params.messages),
        temperature: params.temperature ?? model.defaultParams?.temperature,
        max_tokens: params.maxTokens ?? 4096,
        stream: params.stream ?? false
      };

      // Add search parameters for Grok-4
      if (params.model === "grok-4") {
        if (params.enableSearch ?? this.enableLiveSearch) {
          (requestBody as any).enable_search = true;
          (requestBody as any).search_depth = params.searchDepth ?? this.searchDepth;
        }
      }

      // Add other supported parameters
      if (params.top_p !== undefined) (requestBody as any).top_p = params.top_p;
      if (params.presencePenalty !== undefined) (requestBody as any).presence_penalty = params.presencePenalty;
      if (params.frequencyPenalty !== undefined) (requestBody as any).frequency_penalty = params.frequencyPenalty;
      if (params.stop !== undefined) (requestBody as any).stop = params.stop;

      const response = await fetch(`${this.baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${this.apiKey}`
        },
        body: JSON.stringify(requestBody)
      });

      if (!response.ok) {
        const error = await response.text();
        throw this.buildError(
          `xAI API error: ${error}`,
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
      
      if (error instanceof Error && (error as any).provider === "xai") {
        throw error;
      }
      
      throw this.buildError(
        `Failed to call xAI API: ${error}`,
        "REQUEST_FAILED",
        500,
        error
      );
    }
  }

  /**
   * Generate image using Grok-2-Image
   */
  async generateImage(params: {
    model: string;
    prompt: string;
    size?: string;
    quality?: string;
    style?: string;
    n?: number;
  }): Promise<UniversalAIResponse> {
    if (params.model !== "grok-2-image") {
      throw this.buildError(
        `Model ${params.model} does not support image generation`,
        "CAPABILITY_ERROR",
        400
      );
    }

    this.validateAuth();
    const startTime = Date.now();

    try {
      const requestBody = {
        model: params.model,
        prompt: params.prompt,
        size: params.size ?? "1024x1024",
        quality: params.quality ?? "standard",
        n: params.n ?? 1
      };

      if (params.style) (requestBody as any).style = params.style;

      const response = await fetch(`${this.baseUrl}/images/generations`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${this.apiKey}`
        },
        body: JSON.stringify(requestBody)
      });

      if (!response.ok) {
        const error = await response.text();
        throw this.buildError(
          `xAI Image API error: ${error}`,
          "API_ERROR",
          response.status,
          error
        );
      }

      const data = await response.json();
      const latency = (Date.now() - startTime) / 1000;
      
      this.trackSuccess(latency);

      return {
        content: JSON.stringify((data as any).data || []),
        provider: "xai",
        model: params.model,
        latency,
        metadata: {
          imageCount: (data as any).data?.length || 0
        }
      };
      
    } catch (error) {
      this.trackError(error as Error);
      throw error;
    }
  }

  /**
   * Perform real-time search using Grok-4
   */
  async search(params: {
    model: string;
    query: string;
    searchDepth?: string;
    maxResults?: number;
  }): Promise<UniversalAIResponse> {
    if (params.model !== "grok-4") {
      throw this.buildError(
        `Model ${params.model} does not support real-time search`,
        "CAPABILITY_ERROR",
        400
      );
    }

    // Use chat with search enabled
    return this.chat({
      model: params.model,
      messages: [
        {
          role: "system",
          content: "You are a helpful assistant with real-time search capabilities. Provide accurate, up-to-date information."
        },
        {
          role: "user",
          content: params.query
        }
      ],
      enableSearch: true,
      searchDepth: params.searchDepth ?? "deep",
      maxTokens: params.maxResults ? params.maxResults * 200 : 4096
    });
  }

  /**
   * Format messages for xAI API
   */
  protected formatMessages(messages: ChatCompletionMessageParam[]): any[] {
    return messages.map(msg => {
      if (typeof msg.content === "string") {
        return {
          role: msg.role,
          content: msg.content
        };
      }
      
      // Handle multimodal content if needed
      return {
        role: msg.role,
        content: msg.content
      };
    });
  }

  /**
   * Parse xAI response to universal format
   */
  protected parseResponse(response: any, model: string): UniversalAIResponse {
    if (response.choices && response.choices.length > 0) {
      const choice = response.choices[0];
      
      return {
        content: choice.message?.content || "",
        provider: "xai",
        model: model,
        usage: response.usage ? {
          promptTokens: response.usage.prompt_tokens,
          completionTokens: response.usage.completion_tokens,
          totalTokens: response.usage.total_tokens,
          cost: this.estimateCost(
            model,
            response.usage.prompt_tokens,
            response.usage.completion_tokens
          )
        } : undefined,
        metadata: {
          finishReason: choice.finish_reason,
          searchResults: response.search_results
        }
      };
    }
    
    throw this.buildError(
      "Invalid response format from xAI",
      "PARSE_ERROR",
      500,
      response
    );
  }
}