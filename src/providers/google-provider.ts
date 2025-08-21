import { BaseProvider } from "./base-provider.js";
import {
  UniversalModelConfig,
  UniversalAIResponse,
  ChatCompletionMessageParam,
  ModelCapability
} from "../universal-types.js";

/**
 * Google AI (Gemini) Provider Implementation
 */
export class GoogleProvider extends BaseProvider {
  private projectId?: string;
  private location: string;
  private safetySettings: Record<string, string>;

  constructor(
    apiKey: string,
    projectId?: string,
    location: string = "us-central1",
    safetySettings: Record<string, string> = {}
  ) {
    super("google", `https://generativelanguage.googleapis.com/v1beta`, apiKey);
    this.projectId = projectId;
    this.location = location;
    this.safetySettings = {
      "HARM_CATEGORY_HARASSMENT": "BLOCK_MEDIUM_AND_ABOVE",
      "HARM_CATEGORY_HATE_SPEECH": "BLOCK_MEDIUM_AND_ABOVE",
      "HARM_CATEGORY_SEXUALLY_EXPLICIT": "BLOCK_MEDIUM_AND_ABOVE",
      "HARM_CATEGORY_DANGEROUS_CONTENT": "BLOCK_MEDIUM_AND_ABOVE",
      ...safetySettings
    };
  }

  /**
   * Initialize Google AI models
   */
  async initialize(): Promise<void> {
    this.validateAuth();

    // Gemini 2.5 Pro
    const gemini25Pro: UniversalModelConfig = {
      id: "gemini-2.5-pro",
      displayName: "Gemini 2.5 Pro",
      provider: "google",
      contextWindow: 1000000,
      maxOutputTokens: 8192,
      supportedParams: [
        "temperature", "top_p", "top_k", "max_output_tokens",
        "candidate_count", "stop_sequences", "safety_settings"
      ],
      defaultParams: {
        temperature: 0.7,
        top_p: 0.95,
        top_k: 40,
        candidate_count: 1
      },
      capabilities: [
        { type: "text", level: "expert" },
        { type: "multimodal", level: "expert", details: "Text, image, video, audio" },
        { type: "code", level: "advanced" },
        { type: "reasoning", level: "advanced" },
        { type: "function_calling", level: "advanced" }
      ],
      useCases: ["multimodal", "reasoning", "analysis", "code", "chat"],
      costPerMillionTokens: {
        input: 2.5,
        output: 10.0,
        currency: "USD"
      },
      performanceMetrics: {
        avgLatency: 4.0,
        tokensPerSecond: 50,
        firstTokenLatency: 1.5,
        reliabilityScore: 0.96,
        successRate: 0.97
      },
      benchmarkScores: {
        mmlu: 90.8,
        humanEval: 81.5,
        mathBench: 88.2
      },
      description: "Flagship multimodal model with massive context window",
      bestFor: [
        "large-document-analysis", "multimodal-reasoning", "long-context-tasks",
        "video-analysis", "complex-conversations", "research-synthesis"
      ],
      isMultimodal: true,
      supportsStreaming: true,
      supportsFunctionCalling: true,
      privacyLevel: "public"
    };

    // Gemini 2.5 Flash
    const gemini25Flash: UniversalModelConfig = {
      id: "gemini-2.5-flash",
      displayName: "Gemini 2.5 Flash",
      provider: "google",
      contextWindow: 1000000,
      maxOutputTokens: 8192,
      supportedParams: [
        "temperature", "top_p", "top_k", "max_output_tokens",
        "candidate_count", "stop_sequences", "safety_settings"
      ],
      defaultParams: {
        temperature: 0.7,
        top_p: 0.95,
        top_k: 40
      },
      capabilities: [
        { type: "text", level: "advanced" },
        { type: "multimodal", level: "advanced" },
        { type: "code", level: "basic" },
        { type: "function_calling", level: "basic" }
      ],
      useCases: ["chat", "multimodal", "creative", "code"],
      costPerMillionTokens: {
        input: 0.075,
        output: 0.30,
        currency: "USD"
      },
      performanceMetrics: {
        avgLatency: 1.2,
        tokensPerSecond: 150,
        firstTokenLatency: 0.4,
        reliabilityScore: 0.98,
        successRate: 0.99
      },
      benchmarkScores: {
        mmlu: 86.3,
        humanEval: 74.2
      },
      description: "Ultra-fast multimodal model optimized for speed",
      bestFor: [
        "fast-responses", "real-time-chat", "quick-analysis",
        "cost-effective-multimodal", "high-volume-requests"
      ],
      isMultimodal: true,
      supportsStreaming: true,
      supportsFunctionCalling: true,
      privacyLevel: "public"
    };

    // Gemini 2.5 Flash Thinking
    const gemini25FlashThinking: UniversalModelConfig = {
      id: "gemini-2.5-flash-thinking",
      displayName: "Gemini 2.5 Flash Thinking",
      provider: "google",
      contextWindow: 1000000,
      maxOutputTokens: 8192,
      supportedParams: [
        "temperature", "top_p", "top_k", "max_output_tokens",
        "candidate_count", "safety_settings"
      ],
      defaultParams: {
        temperature: 0.7,
        top_p: 0.95,
        top_k: 40
      },
      capabilities: [
        { type: "text", level: "expert" },
        { type: "reasoning", level: "advanced" },
        { type: "code", level: "advanced" },
        { type: "multimodal", level: "basic" }
      ],
      useCases: ["reasoning", "analysis", "code", "chat"],
      costPerMillionTokens: {
        input: 0.15,
        output: 0.60,
        currency: "USD"
      },
      performanceMetrics: {
        avgLatency: 2.5,
        tokensPerSecond: 100,
        firstTokenLatency: 0.8,
        reliabilityScore: 0.97,
        successRate: 0.98
      },
      benchmarkScores: {
        mmlu: 88.1,
        humanEval: 79.8,
        mathBench: 85.3
      },
      description: "Fast model with enhanced reasoning capabilities",
      bestFor: [
        "reasoning-with-speed", "problem-solving", "code-analysis",
        "mathematical-tasks", "balanced-performance"
      ],
      supportsStreaming: true,
      supportsFunctionCalling: true,
      privacyLevel: "public"
    };

    // Register models
    this.models.set("gemini-2.5-pro", gemini25Pro);
    this.models.set("gemini-2.5-flash", gemini25Flash);
    this.models.set("gemini-2.5-flash-thinking", gemini25FlashThinking);
  }

  /**
   * Send chat completion request to Google AI
   */
  async chat(params: {
    model: string;
    messages: ChatCompletionMessageParam[];
    temperature?: number;
    maxTokens?: number;
    stream?: boolean;
    topP?: number;
    topK?: number;
    candidateCount?: number;
    stopSequences?: string[];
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
        contents: this.formatMessages(params.messages),
        generationConfig: {
          temperature: params.temperature ?? model.defaultParams?.temperature,
          topP: params.topP ?? model.defaultParams?.top_p,
          topK: params.topK ?? model.defaultParams?.top_k,
          maxOutputTokens: params.maxTokens ?? 4096,
          candidateCount: params.candidateCount ?? 1,
          stopSequences: params.stopSequences
        },
        safetySettings: this.buildSafetySettings()
      };

      // Remove undefined values
      Object.keys(requestBody.generationConfig).forEach(key => {
        if ((requestBody.generationConfig as any)[key] === undefined) {
          delete (requestBody.generationConfig as any)[key];
        }
      });

      const url = `${this.baseUrl}/models/${params.model}:generateContent`;
      
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": this.apiKey!
        },
        body: JSON.stringify(requestBody)
      });

      if (!response.ok) {
        const error = await response.text();
        throw this.buildError(
          `Google AI API error: ${error}`,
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
      
      if (error instanceof Error && (error as any).provider === "google") {
        throw error;
      }
      
      throw this.buildError(
        `Failed to call Google AI API: ${error}`,
        "REQUEST_FAILED",
        500,
        error
      );
    }
  }

  /**
   * Format messages for Google AI API
   */
  protected formatMessages(messages: ChatCompletionMessageParam[]): any[] {
    return messages.map(msg => {
      // Convert OpenAI format to Google AI format
      const role = msg.role === "assistant" ? "model" : "user";
      
      if (typeof msg.content === "string") {
        return {
          role,
          parts: [{ text: msg.content }]
        };
      }
      
      // Handle multimodal content
      if (Array.isArray(msg.content)) {
        const parts = msg.content.map((part: any) => {
          if (part.type === "text") {
            return { text: part.text };
          } else if (part.type === "image_url") {
            // Convert image URL to inline data
            return {
              inlineData: {
                mimeType: "image/jpeg", // Default, should be detected
                data: part.image_url.url.split(",")[1] // Remove data: prefix
              }
            };
          }
          return part;
        });
        
        return { role, parts };
      }
      
      return {
        role,
        parts: [{ text: String(msg.content) }]
      };
    });
  }

  /**
   * Parse Google AI response to universal format
   */
  protected parseResponse(response: any, model: string): UniversalAIResponse {
    if (response.candidates && response.candidates.length > 0) {
      const candidate = response.candidates[0];
      
      if (!candidate.content || !candidate.content.parts) {
        throw this.buildError(
          "Invalid response format from Google AI",
          "PARSE_ERROR",
          500,
          response
        );
      }

      const content = candidate.content.parts
        .filter((part: any) => part.text)
        .map((part: any) => part.text)
        .join("");

      return {
        content,
        provider: "google",
        model: model,
        usage: response.usageMetadata ? {
          promptTokens: response.usageMetadata.promptTokenCount || 0,
          completionTokens: response.usageMetadata.candidatesTokenCount || 0,
          totalTokens: response.usageMetadata.totalTokenCount || 0,
          cost: this.estimateCost(
            model,
            response.usageMetadata.promptTokenCount || 0,
            response.usageMetadata.candidatesTokenCount || 0
          )
        } : undefined,
        metadata: {
          finishReason: candidate.finishReason,
          safetyRatings: candidate.safetyRatings
        }
      };
    }
    
    throw this.buildError(
      "No valid candidates in Google AI response",
      "PARSE_ERROR",
      500,
      response
    );
  }

  /**
   * Build safety settings for Google AI
   */
  private buildSafetySettings(): any[] {
    return Object.entries(this.safetySettings).map(([category, threshold]) => ({
      category,
      threshold
    }));
  }
}