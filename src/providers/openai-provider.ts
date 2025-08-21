import OpenAI from "openai";
import { BaseProvider } from "./base-provider.js";
import {
  UniversalModelConfig,
  UniversalAIResponse,
  ChatCompletionMessageParam
} from "../universal-types.js";

/**
 * Enhanced OpenAI Provider with Universal Model Support
 */
export class OpenAIProvider extends BaseProvider {
  private client: OpenAI;
  private isAzure: boolean;
  private deployments?: Record<string, string>;

  constructor(
    apiKey: string,
    baseUrl?: string,
    orgId?: string,
    isAzure: boolean = false,
    azureEndpoint?: string,
    azureApiVersion?: string,
    deployments?: Record<string, string>
  ) {
    const url = isAzure ? azureEndpoint : (baseUrl || "https://api.openai.com/v1");
    super(isAzure ? "azure" : "openai", url!, apiKey);
    
    this.isAzure = isAzure;
    this.deployments = deployments;
    
    if (isAzure) {
      this.client = new OpenAI({
        apiKey: apiKey,
        baseURL: `${azureEndpoint}/openai/deployments`,
        defaultQuery: { 'api-version': azureApiVersion || '2025-01-01-preview' },
        defaultHeaders: {
          'api-key': apiKey,
        }
      });
    } else {
      this.client = new OpenAI({
        apiKey: apiKey,
        baseURL: baseUrl,
        organization: orgId
      });
    }
  }

  /**
   * Initialize OpenAI/Azure models
   */
  async initialize(): Promise<void> {
    this.validateAuth();

    // GPT-5 Reasoning Model
    const gpt5: UniversalModelConfig = {
      id: "gpt-5",
      displayName: "GPT-5",
      provider: this.isAzure ? "azure" : "openai",
      deployment: this.deployments?.["gpt-5"],
      contextWindow: 272000,
      maxOutputTokens: 65536,
      supportedParams: ["reasoning_effort", "verbosity", "max_completion_tokens"],
      defaultParams: {
        reasoning_effort: "medium",
        verbosity: "medium"
      },
      capabilities: [
        { type: "text", level: "expert" },
        { type: "reasoning", level: "expert" },
        { type: "code", level: "expert" },
        { type: "multimodal", level: "basic" }
      ],
      useCases: ["reasoning", "analysis", "code", "research"],
      costPerMillionTokens: {
        input: 10.0,
        output: 30.0,
        currency: "USD"
      },
      performanceMetrics: {
        avgLatency: 15.0,
        tokensPerSecond: 20,
        firstTokenLatency: 3.0,
        reliabilityScore: 0.98,
        successRate: 0.99
      },
      benchmarkScores: {
        gpqa: 83.3,
        mmlu: 92.1,
        humanEval: 89.5,
        mathBench: 94.2
      },
      description: "Advanced reasoning model with massive context window",
      bestFor: [
        "complex-reasoning", "mathematical-proofs", "code-generation",
        "technical-analysis", "academic-research", "debugging"
      ],
      limitations: ["Higher cost", "Longer response times"],
      supportsStreaming: false,
      supportsFunctionCalling: false,
      privacyLevel: "public"
    };

    // GPT-5-Chat Model
    const gpt5Chat: UniversalModelConfig = {
      id: "gpt-5-chat",
      displayName: "GPT-5 Chat",
      provider: this.isAzure ? "azure" : "openai",
      deployment: this.deployments?.["gpt-5-chat"],
      contextWindow: 128000,
      maxOutputTokens: 32768,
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
      capabilities: [
        { type: "text", level: "expert" },
        { type: "code", level: "advanced" },
        { type: "multimodal", level: "advanced" },
        { type: "function_calling", level: "expert" }
      ],
      useCases: ["chat", "creative", "code", "multimodal"],
      costPerMillionTokens: {
        input: 5.0,
        output: 15.0,
        currency: "USD"
      },
      performanceMetrics: {
        avgLatency: 3.0,
        tokensPerSecond: 80,
        firstTokenLatency: 0.8,
        reliabilityScore: 0.99,
        successRate: 0.995
      },
      benchmarkScores: {
        mmlu: 88.7,
        humanEval: 85.2
      },
      description: "Fast multimodal chat model optimized for conversations",
      bestFor: [
        "conversations", "creative-writing", "quick-responses", "brainstorming",
        "multimodal-tasks", "function-calling"
      ],
      isMultimodal: true,
      supportsStreaming: true,
      supportsFunctionCalling: true,
      privacyLevel: "public"
    };

    // GPT-4o Model
    const gpt4o: UniversalModelConfig = {
      id: "gpt-4o",
      displayName: "GPT-4o",
      provider: this.isAzure ? "azure" : "openai",
      deployment: this.deployments?.["gpt-4o"],
      contextWindow: 128000,
      maxOutputTokens: 16384,
      supportedParams: [
        "temperature", "top_p", "presence_penalty", "frequency_penalty",
        "max_completion_tokens", "stream", "response_format", "seed"
      ],
      defaultParams: {
        temperature: 0.7,
        top_p: 1.0
      },
      capabilities: [
        { type: "text", level: "expert" },
        { type: "multimodal", level: "expert" },
        { type: "code", level: "advanced" },
        { type: "function_calling", level: "expert" }
      ],
      useCases: ["multimodal", "chat", "analysis", "code"],
      costPerMillionTokens: {
        input: 5.0,
        output: 15.0,
        currency: "USD"
      },
      performanceMetrics: {
        avgLatency: 2.0,
        tokensPerSecond: 90,
        firstTokenLatency: 0.5,
        reliabilityScore: 0.98,
        successRate: 0.99
      },
      benchmarkScores: {
        mmlu: 87.2,
        humanEval: 84.1
      },
      description: "Flagship multimodal model with vision and text capabilities",
      bestFor: [
        "image-analysis", "multimodal-tasks", "visual-reasoning",
        "chart-interpretation", "document-analysis"
      ],
      isMultimodal: true,
      supportsStreaming: true,
      supportsFunctionCalling: true,
      privacyLevel: "public"
    };

    // o3 Model
    const o3: UniversalModelConfig = {
      id: "o3",
      displayName: "o3",
      provider: this.isAzure ? "azure" : "openai",
      deployment: this.deployments?.["o3"],
      contextWindow: 200000,
      maxOutputTokens: 100000,
      supportedParams: ["reasoning_effort", "max_completion_tokens"],
      defaultParams: {
        reasoning_effort: "medium"
      },
      capabilities: [
        { type: "reasoning", level: "expert" },
        { type: "text", level: "expert" },
        { type: "code", level: "expert" }
      ],
      useCases: ["reasoning", "analysis", "code", "research"],
      costPerMillionTokens: {
        input: 20.0,
        output: 80.0,
        currency: "USD"
      },
      performanceMetrics: {
        avgLatency: 25.0,
        tokensPerSecond: 15,
        firstTokenLatency: 5.0,
        reliabilityScore: 0.97,
        successRate: 0.98
      },
      benchmarkScores: {
        gpqa: 83.3,
        mmlu: 91.8,
        mathBench: 96.7
      },
      description: "Ultra-high performance reasoning model",
      bestFor: [
        "complex-mathematical-reasoning", "scientific-analysis",
        "advanced-code-generation", "research-tasks"
      ],
      limitations: ["Very high cost", "Longer response times"],
      supportsStreaming: false,
      supportsFunctionCalling: false,
      privacyLevel: "public"
    };

    // o1-preview Model
    const o1Preview: UniversalModelConfig = {
      id: "o1-preview",
      displayName: "o1-preview",
      provider: this.isAzure ? "azure" : "openai",
      deployment: this.deployments?.["o1-preview"],
      contextWindow: 128000,
      maxOutputTokens: 32768,
      supportedParams: ["max_completion_tokens"],
      capabilities: [
        { type: "reasoning", level: "advanced" },
        { type: "text", level: "expert" },
        { type: "code", level: "advanced" }
      ],
      useCases: ["reasoning", "code", "analysis"],
      costPerMillionTokens: {
        input: 15.0,
        output: 60.0,
        currency: "USD"
      },
      performanceMetrics: {
        avgLatency: 20.0,
        tokensPerSecond: 18,
        firstTokenLatency: 4.0,
        reliabilityScore: 0.96,
        successRate: 0.97
      },
      benchmarkScores: {
        gpqa: 78.2,
        mmlu: 89.3,
        humanEval: 83.7
      },
      description: "Alternative reasoning approach model",
      bestFor: ["reasoning-tasks", "problem-solving", "code-debugging"],
      limitations: ["High cost", "No streaming"],
      supportsStreaming: false,
      supportsFunctionCalling: false,
      privacyLevel: "public"
    };

    // o1-mini Model
    const o1Mini: UniversalModelConfig = {
      id: "o1-mini",
      displayName: "o1-mini",
      provider: this.isAzure ? "azure" : "openai",
      deployment: this.deployments?.["o1-mini"],
      contextWindow: 128000,
      maxOutputTokens: 65536,
      supportedParams: ["max_completion_tokens"],
      capabilities: [
        { type: "reasoning", level: "basic" },
        { type: "text", level: "advanced" },
        { type: "code", level: "basic" }
      ],
      useCases: ["reasoning", "code"],
      costPerMillionTokens: {
        input: 3.0,
        output: 12.0,
        currency: "USD"
      },
      performanceMetrics: {
        avgLatency: 8.0,
        tokensPerSecond: 25,
        firstTokenLatency: 2.0,
        reliabilityScore: 0.97,
        successRate: 0.98
      },
      benchmarkScores: {
        mmlu: 82.1,
        humanEval: 74.3
      },
      description: "Cost-effective reasoning model for simpler tasks",
      bestFor: ["basic-reasoning", "cost-sensitive-reasoning", "simple-code-tasks"],
      supportsStreaming: false,
      supportsFunctionCalling: false,
      privacyLevel: "public"
    };

    // DALL-E 3 Model
    const dalle3: UniversalModelConfig = {
      id: "dall-e-3",
      displayName: "DALL-E 3",
      provider: this.isAzure ? "azure" : "openai",
      deployment: this.deployments?.["dall-e-3"],
      contextWindow: 4000,
      maxOutputTokens: 1,
      supportedParams: ["size", "quality", "style", "n"],
      defaultParams: {
        size: "1024x1024",
        quality: "standard",
        n: 1
      },
      capabilities: [
        { type: "image", level: "expert", details: "Image generation from text" }
      ],
      useCases: ["creative"],
      costPerMillionTokens: {
        input: 40.0,
        output: 40.0,
        currency: "USD"
      },
      performanceMetrics: {
        avgLatency: 10.0,
        tokensPerSecond: 0,
        reliabilityScore: 0.95,
        successRate: 0.96
      },
      description: "Advanced image generation model",
      bestFor: ["high-quality-images", "creative-content", "detailed-artwork"],
      limitations: ["Image generation only", "Higher cost"],
      supportsStreaming: false,
      supportsFunctionCalling: false,
      privacyLevel: "public"
    };

    // Register all models
    this.models.set("gpt-5", gpt5);
    this.models.set("gpt-5-chat", gpt5Chat);
    this.models.set("gpt-4o", gpt4o);
    this.models.set("o3", o3);
    this.models.set("o1-preview", o1Preview);
    this.models.set("o1-mini", o1Mini);
    this.models.set("dall-e-3", dalle3);
  }

  /**
   * Send chat completion request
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
      const modelName = this.isAzure && model.deployment ? model.deployment : params.model;
      
      const completion = await this.client.chat.completions.create({
        model: modelName,
        messages: this.formatMessages(params.messages),
        temperature: params.temperature,
        max_completion_tokens: params.maxTokens,
        stream: params.stream,
        ...this.filterSupportedParams(params, model)
      });

      const latency = (Date.now() - startTime) / 1000;
      this.trackSuccess(latency);

      return this.parseResponse(completion, params.model);
      
    } catch (error) {
      this.trackError(error as Error);
      
      throw this.buildError(
        `OpenAI API error: ${error}`,
        "API_ERROR",
        500,
        error
      );
    }
  }

  /**
   * Reasoning request for GPT-5 and o-series models
   */
  async reason(params: {
    model: string;
    query: string;
    reasoningEffort?: string;
    context?: string;
    maxTokens?: number;
  }): Promise<UniversalAIResponse> {
    const reasoningModels = ["gpt-5", "o3", "o1-preview", "o1-mini"];
    
    if (!reasoningModels.includes(params.model)) {
      throw this.buildError(
        `Model ${params.model} does not support reasoning mode`,
        "CAPABILITY_ERROR",
        400
      );
    }

    const messages: ChatCompletionMessageParam[] = [
      {
        role: "user",
        content: params.context 
          ? `Context: ${params.context}\n\nQuestion: ${params.query}`
          : params.query
      }
    ];

    const chatParams: any = {
      model: params.model,
      messages,
      maxTokens: params.maxTokens
    };

    // Add reasoning effort for supported models
    if (params.model === "gpt-5" && params.reasoningEffort) {
      chatParams.reasoning_effort = params.reasoningEffort;
    }

    return this.chat(chatParams);
  }

  /**
   * Generate image using DALL-E 3
   */
  async generateImage(params: {
    model: string;
    prompt: string;
    size?: string;
    quality?: string;
    style?: string;
    n?: number;
  }): Promise<UniversalAIResponse> {
    if (params.model !== "dall-e-3") {
      throw this.buildError(
        `Model ${params.model} does not support image generation`,
        "CAPABILITY_ERROR",
        400
      );
    }

    this.validateAuth();
    const startTime = Date.now();

    try {
      const modelName = this.isAzure ? this.deployments?.["dall-e-3"] || params.model : params.model;
      
      const image = await this.client.images.generate({
        model: modelName,
        prompt: params.prompt,
        size: params.size as any || "1024x1024",
        quality: params.quality as any || "standard",
        style: params.style as any,
        n: params.n || 1
      });

      const latency = (Date.now() - startTime) / 1000;
      this.trackSuccess(latency);

      return {
        content: JSON.stringify(image.data || []),
        provider: this.isAzure ? "azure" : "openai",
        model: params.model,
        latency,
        metadata: {
          imageCount: image.data?.length || 0
        }
      };
      
    } catch (error) {
      this.trackError(error as Error);
      throw error;
    }
  }

  /**
   * Format messages for OpenAI API
   */
  protected formatMessages(messages: ChatCompletionMessageParam[]): any[] {
    return messages;
  }

  /**
   * Parse OpenAI response to universal format
   */
  protected parseResponse(response: any, model: string): UniversalAIResponse {
    if (response.choices && response.choices.length > 0) {
      const choice = response.choices[0];
      
      return {
        content: choice.message?.content || "",
        provider: this.isAzure ? "azure" : "openai",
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
      "Invalid response format from OpenAI",
      "PARSE_ERROR",
      500,
      response
    );
  }

  /**
   * Filter parameters based on model support
   */
  private filterSupportedParams(params: any, model: UniversalModelConfig): any {
    const filtered: any = {};
    
    for (const param of model.supportedParams) {
      if (params[param] !== undefined) {
        filtered[param] = params[param];
      }
    }

    return filtered;
  }
}