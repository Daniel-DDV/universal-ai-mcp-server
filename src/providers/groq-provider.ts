import { BaseProvider } from "./base-provider.js";
import {
  UniversalModelConfig,
  UniversalAIResponse,
  ChatCompletionMessageParam
} from "../universal-types.js";

/**
 * Groq Provider Implementation - Ultra-fast inference
 */
export class GroqProvider extends BaseProvider {
  private priorityTier: "free" | "paid";

  constructor(
    apiKey: string,
    baseUrl: string = "https://api.groq.com/openai/v1",
    priorityTier: "free" | "paid" = "free"
  ) {
    super("groq", baseUrl, apiKey);
    this.priorityTier = priorityTier;
  }

  /**
   * Initialize Groq models
   */
  async initialize(): Promise<void> {
    this.validateAuth();

    // Llama 3.3 70B Versatile
    const llama33: UniversalModelConfig = {
      id: "llama-3.3-70b-versatile",
      displayName: "Llama 3.3 70B Versatile",
      provider: "groq",
      contextWindow: 131072,
      maxOutputTokens: 32768,
      supportedParams: [
        "temperature", "top_p", "max_tokens", "stream",
        "stop", "presence_penalty", "frequency_penalty"
      ],
      defaultParams: {
        temperature: 0.7,
        top_p: 1.0
      },
      capabilities: [
        { type: "text", level: "advanced" },
        { type: "code", level: "advanced" },
        { type: "reasoning", level: "basic" },
        { type: "function_calling", level: "basic" }
      ],
      useCases: ["chat", "code", "analysis", "creative"],
      costPerMillionTokens: {
        input: 0.59,
        output: 0.79,
        currency: "USD"
      },
      performanceMetrics: {
        avgLatency: 0.8,
        tokensPerSecond: 1521, // Groq's flagship speed
        firstTokenLatency: 0.1,
        reliabilityScore: 0.95,
        successRate: 0.96
      },
      benchmarkScores: {
        mmlu: 79.8,
        humanEval: 69.2
      },
      description: "Ultra-fast general purpose model with excellent code capabilities",
      bestFor: [
        "ultra-fast-responses", "real-time-chat", "code-generation",
        "interactive-applications", "low-latency-requirements"
      ],
      supportsStreaming: true,
      supportsFunctionCalling: true,
      privacyLevel: "public"
    };

    // GPT-OSS 120B (OpenAI models on Groq)
    const gptOss120B: UniversalModelConfig = {
      id: "gpt-oss-120b",
      displayName: "GPT-OSS 120B",
      provider: "groq",
      contextWindow: 32768,
      maxOutputTokens: 8192,
      supportedParams: [
        "temperature", "top_p", "max_tokens", "stream",
        "stop", "presence_penalty", "frequency_penalty"
      ],
      defaultParams: {
        temperature: 0.7,
        top_p: 1.0
      },
      capabilities: [
        { type: "text", level: "expert" },
        { type: "code", level: "advanced" },
        { type: "reasoning", level: "advanced" }
      ],
      useCases: ["reasoning", "code", "analysis", "chat"],
      costPerMillionTokens: {
        input: 1.25,
        output: 1.25,
        currency: "USD"
      },
      performanceMetrics: {
        avgLatency: 1.5,
        tokensPerSecond: 800,
        firstTokenLatency: 0.2,
        reliabilityScore: 0.94,
        successRate: 0.95
      },
      benchmarkScores: {
        mmlu: 84.7,
        humanEval: 78.1
      },
      description: "High-quality OpenAI-compatible model on ultra-fast Groq infrastructure",
      bestFor: [
        "quality-with-speed", "complex-reasoning-fast", "premium-applications",
        "balanced-performance", "production-workloads"
      ],
      supportsStreaming: true,
      supportsFunctionCalling: true,
      privacyLevel: "public"
    };

    // GPT-OSS 20B (Smaller, faster)
    const gptOss20B: UniversalModelConfig = {
      id: "gpt-oss-20b",
      displayName: "GPT-OSS 20B",
      provider: "groq",
      contextWindow: 32768,
      maxOutputTokens: 8192,
      supportedParams: [
        "temperature", "top_p", "max_tokens", "stream",
        "stop", "presence_penalty", "frequency_penalty"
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
      useCases: ["chat", "creative", "code"],
      costPerMillionTokens: {
        input: 0.18,
        output: 0.18,
        currency: "USD"
      },
      performanceMetrics: {
        avgLatency: 0.5,
        tokensPerSecond: 2000, // Ultra-fast
        firstTokenLatency: 0.05,
        reliabilityScore: 0.96,
        successRate: 0.97
      },
      benchmarkScores: {
        mmlu: 78.2,
        humanEval: 65.8
      },
      description: "Ultra-fast lightweight model for simple tasks",
      bestFor: [
        "instant-responses", "simple-chat", "rapid-prototyping",
        "cost-effective-speed", "high-throughput-applications"
      ],
      supportsStreaming: true,
      supportsFunctionCalling: true,
      privacyLevel: "public"
    };

    // Llama 3.1 8B Instant (Budget option)
    const llama318B: UniversalModelConfig = {
      id: "llama-3.1-8b-instant",
      displayName: "Llama 3.1 8B Instant",
      provider: "groq",
      contextWindow: 131072,
      maxOutputTokens: 8192,
      supportedParams: [
        "temperature", "top_p", "max_tokens", "stream", "stop"
      ],
      defaultParams: {
        temperature: 0.7,
        top_p: 1.0
      },
      capabilities: [
        { type: "text", level: "basic" },
        { type: "code", level: "basic" }
      ],
      useCases: ["chat", "creative"],
      costPerMillionTokens: {
        input: 0.05,
        output: 0.08,
        currency: "USD"
      },
      performanceMetrics: {
        avgLatency: 0.3,
        tokensPerSecond: 2500,
        firstTokenLatency: 0.03,
        reliabilityScore: 0.97,
        successRate: 0.98
      },
      benchmarkScores: {
        mmlu: 68.4,
        humanEval: 58.3
      },
      description: "Ultra-budget ultra-fast model for basic tasks",
      bestFor: [
        "ultra-low-cost", "instant-responses", "simple-questions",
        "high-volume-basic-tasks", "testing-prototypes"
      ],
      limitations: ["Limited reasoning", "Basic capabilities only"],
      supportsStreaming: true,
      supportsFunctionCalling: false,
      privacyLevel: "public"
    };

    // Register models
    this.models.set("llama-3.3-70b-versatile", llama33);
    this.models.set("gpt-oss-120b", gptOss120B);
    this.models.set("gpt-oss-20b", gptOss20B);
    this.models.set("llama-3.1-8b-instant", llama318B);
  }

  /**
   * Send chat completion request to Groq
   */
  async chat(params: {
    model: string;
    messages: ChatCompletionMessageParam[];
    temperature?: number;
    maxTokens?: number;
    stream?: boolean;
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

      // Add other supported parameters
      if (params.top_p !== undefined) (requestBody as any).top_p = params.top_p;
      if (params.stop !== undefined) (requestBody as any).stop = params.stop;
      if (params.presence_penalty !== undefined) (requestBody as any).presence_penalty = params.presence_penalty;
      if (params.frequency_penalty !== undefined) (requestBody as any).frequency_penalty = params.frequency_penalty;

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
          `Groq API error: ${error}`,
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
      
      if (error instanceof Error && (error as any).provider === "groq") {
        throw error;
      }
      
      throw this.buildError(
        `Failed to call Groq API: ${error}`,
        "REQUEST_FAILED",
        500,
        error
      );
    }
  }

  /**
   * Format messages for Groq API (OpenAI-compatible)
   */
  protected formatMessages(messages: ChatCompletionMessageParam[]): any[] {
    return messages.map(msg => ({
      role: msg.role,
      content: typeof msg.content === "string" ? msg.content : JSON.stringify(msg.content)
    }));
  }

  /**
   * Parse Groq response to universal format
   */
  protected parseResponse(response: any, model: string): UniversalAIResponse {
    if (response.choices && response.choices.length > 0) {
      const choice = response.choices[0];
      
      return {
        content: choice.message?.content || "",
        provider: "groq",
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
          finishReason: choice.finish_reason
        }
      };
    }
    
    throw this.buildError(
      "Invalid response format from Groq",
      "PARSE_ERROR",
      500,
      response
    );
  }
}