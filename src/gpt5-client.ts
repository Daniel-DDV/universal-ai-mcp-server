import { OpenAI } from "openai";
import { AzureOpenAI } from "openai";
import { ChatCompletionMessageParam, ChatCompletionChunk } from "openai/resources/chat/completions.js";
import { Stream } from "openai/streaming.js";
import { 
  GPT5ClientOptions, 
  ChatRequest, 
  ReasoningRequest,
  SmartRequest,
  CodeRequest,
  DesignRequest,
  TextGenerationRequest,
  ConversationSession, 
  ConversationRequest,
  ChatResponse,
  MODEL_CONFIGS,
  ChainOfThoughtRequest,
  StreamOptions,
  GPT5Error,
  ProviderType
} from "./types.js";
import { ModelRouter } from "./model-router.js";

export class GPT5Client {
  private clients: Map<string, OpenAI | AzureOpenAI> = new Map();
  private options: GPT5ClientOptions;
  private sessions: Map<string, ConversationSession> = new Map();
  private modelRouter: ModelRouter;
  private provider: ProviderType;

  constructor(options: GPT5ClientOptions) {
    this.options = options;
    this.provider = options.provider;
    
    // Initialize clients based on provider
    if (this.provider === "azure") {
      // Azure OpenAI initialization
      if (!options.azureApiKey || !options.azureEndpoint || !options.azureDeployments) {
        throw new Error("Azure configuration is incomplete. Check API key, endpoint, and deployments.");
      }
      
      this.clients.set("gpt-5", new AzureOpenAI({
        apiKey: options.azureApiKey,
        endpoint: options.azureEndpoint,
        deployment: options.azureDeployments.gpt5,
        apiVersion: options.azureApiVersion || "2025-01-01-preview",
      }));

      this.clients.set("gpt-5-chat", new AzureOpenAI({
        apiKey: options.azureApiKey,
        endpoint: options.azureEndpoint,
        deployment: options.azureDeployments.gpt5Chat,
        apiVersion: options.azureApiVersion || "2025-01-01-preview",
      }));
    } else {
      // Standard OpenAI initialization
      if (!options.openaiApiKey) {
        throw new Error("OpenAI API key is required when using standard OpenAI provider.");
      }
      
      const openaiConfig: any = {
        apiKey: options.openaiApiKey,
      };
      
      if (options.openaiBaseUrl) {
        openaiConfig.baseURL = options.openaiBaseUrl;
      }
      
      if (options.openaiOrgId) {
        openaiConfig.organization = options.openaiOrgId;
      }
      
      // Create single client for OpenAI (models are specified in the request)
      const openaiClient = new OpenAI(openaiConfig);
      this.clients.set("gpt-5", openaiClient);
      this.clients.set("gpt-5-chat", openaiClient);
    }

    // Initialize model router
    this.modelRouter = new ModelRouter(
      options.defaultChatModel || "gpt-5-chat",
      options.defaultReasoningModel || "gpt-5",
      options.enableModelRouting !== false
    );
  }

  /**
   * Get the correct model name based on provider
   */
  private getModelName(model: string): string {
    if (this.provider === "azure") {
      // For Azure, use deployment names
      if (model === "gpt-5") {
        return this.options.azureDeployments?.gpt5 || "gpt-5";
      } else if (model === "gpt-5-chat") {
        return this.options.azureDeployments?.gpt5Chat || "gpt-5-chat";
      }
    } else {
      // For OpenAI, use model names
      if (model === "gpt-5") {
        return this.options.openaiModels?.gpt5 || "gpt-5";
      } else if (model === "gpt-5-chat") {
        return this.options.openaiModels?.gpt5Chat || "gpt-5-chat";
      }
    }
    return model;
  }

  /**
   * Smart chat that automatically selects the best model
   */
  async smartChat(request: SmartRequest): Promise<ChatResponse> {
    try {
      // Select the optimal model
      const modelSelection = this.modelRouter.selectModel(
        request.message,
        request.preferredModel,
        request.forceModel
      );

      const model = modelSelection.selectedModel;
      const config = MODEL_CONFIGS[model];

      // Route to appropriate handler based on model type
      if (config.type === "chat") {
        return await this.chatWithModel(
          {
            message: request.message,
            systemPrompt: request.systemPrompt,
            temperature: request.temperature,
            maxTokens: request.maxTokens,
            stream: request.stream
          },
          model
        );
      } else {
        return await this.reasonWithModel(
          {
            query: request.message,
            systemPrompt: request.systemPrompt,
            reasoningEffort: request.reasoningEffort,
            maxTokens: request.maxTokens,
            context: request.systemPrompt
          },
          model
        );
      }
    } catch (error) {
      throw this.handleError(error, "smart-chat");
    }
  }

  /**
   * Chat using GPT-5-chat model with full parameter support
   */
  async chat(request: ChatRequest): Promise<ChatResponse> {
    return await this.chatWithModel(request, "gpt-5-chat");
  }

  /**
   * Reasoning using GPT-5 model
   */
  async reason(request: ReasoningRequest): Promise<ChatResponse> {
    return await this.reasonWithModel(request, "gpt-5");
  }

  /**
   * Internal chat handler for chat models
   */
  private async chatWithModel(request: ChatRequest, model: string): Promise<ChatResponse> {
    try {
      const client = this.clients.get(model) || this.clients.get("gpt-5-chat")!;
      const messages: ChatCompletionMessageParam[] = [];
      
      if (request.systemPrompt) {
        messages.push({ role: "system", content: request.systemPrompt });
      }
      
      messages.push({ role: "user", content: request.message });

      // Get the correct model name based on provider
      const modelName = this.getModelName(model);
      
      const params: any = {
        messages,
        model: modelName,
        max_completion_tokens: Math.min(request.maxTokens || 16384, 16384),
        temperature: request.temperature,
        top_p: request.topP,
        presence_penalty: request.presencePenalty,
        frequency_penalty: request.frequencyPenalty,
        stream: request.stream
      };

      // Add response format if specified
      if (request.responseFormat) {
        params.response_format = { type: request.responseFormat };
      }

      // Add seed for reproducibility if specified
      if (request.seed !== undefined) {
        params.seed = request.seed;
      }

      // Remove undefined parameters
      Object.keys(params).forEach(key => 
        params[key] === undefined && delete params[key]
      );

      if (request.stream) {
        const stream = await client.chat.completions.create(params);
        return {
          content: "",
          model,
          stream: stream as any
        };
      }

      const response = await client.chat.completions.create(params);

      if (!response.choices[0]?.message?.content) {
        throw new Error("No response content from GPT-5-chat");
      }

      return {
        content: response.choices[0].message.content,
        model,
        usage: response.usage ? {
          promptTokens: response.usage.prompt_tokens,
          completionTokens: response.usage.completion_tokens,
          totalTokens: response.usage.total_tokens
        } : undefined
      };
    } catch (error) {
      throw this.handleError(error, model);
    }
  }

  /**
   * Internal reasoning handler for reasoning models
   */
  private async reasonWithModel(request: ReasoningRequest, model: string): Promise<ChatResponse> {
    try {
      const client = this.clients.get(model) || this.clients.get("gpt-5")!;
      
      const systemPrompt = request.systemPrompt || 
        `You are an advanced reasoning assistant. Provide thorough analysis with clear reasoning.`;

      const messages: ChatCompletionMessageParam[] = [
        { role: "system", content: systemPrompt },
        { role: "user", content: request.context ? `${request.context}\n\n${request.query}` : request.query }
      ];

      const params: any = {
        messages,
        model: this.getModelName(model),
        max_completion_tokens: request.maxTokens || 32768
      };

      // Add reasoning-specific parameters
      if (request.reasoningEffort) {
        params.reasoning_effort = request.reasoningEffort;
      }
      if (request.verbosity) {
        params.verbosity = request.verbosity;
      }

      const response = await client.chat.completions.create(params);

      if (!response.choices[0]?.message?.content) {
        throw new Error(`No response content from ${model}`);
      }

      return {
        content: response.choices[0].message.content,
        model,
        usage: response.usage ? {
          promptTokens: response.usage.prompt_tokens,
          completionTokens: response.usage.completion_tokens,
          totalTokens: response.usage.total_tokens
        } : undefined
      };
    } catch (error) {
      throw this.handleError(error, model);
    }
  }

  /**
   * Code analysis and generation
   */
  async analyzeCode(request: CodeRequest): Promise<ChatResponse> {
    try {
      // Determine the best model for code tasks
      const useReasoning = ["review", "optimize", "debug", "refactor", "test"].includes(request.task);
      const model = request.model || (useReasoning ? "gpt-5" : "gpt-5-chat");

      const taskPrompts: Record<string, string> = {
        review: "Review this code for best practices, potential issues, and improvements. Be thorough and specific.",
        optimize: "Optimize this code for performance and efficiency. Explain each optimization.",
        debug: "Debug this code and identify any issues or bugs. Provide fixes with explanations.",
        explain: "Explain what this code does in detail, including its purpose, logic flow, and key components.",
        refactor: "Refactor this code for better maintainability, readability, and design patterns.",
        test: "Generate comprehensive unit tests for this code with edge cases and assertions.",
        document: "Generate detailed documentation including function descriptions, parameters, returns, and examples."
      };

      const systemPrompt = `You are an expert ${request.language || "software"} developer. ${taskPrompts[request.task]}
${request.context ? `\nContext: ${request.context}` : ""}`;

      const codeBlock = `\`\`\`${request.language || ""}\n${request.code}\n\`\`\``;

      if (MODEL_CONFIGS[model]?.type === "reasoning") {
        return await this.reasonWithModel({
          query: codeBlock,
          systemPrompt,
          reasoningEffort: request.reasoningEffort || "high",
          maxTokens: request.maxTokens
        }, model);
      } else {
        return await this.chatWithModel({
          message: codeBlock,
          systemPrompt,
          temperature: request.temperature || 0.2,
          maxTokens: request.maxTokens
        }, model);
      }
    } catch (error) {
      throw this.handleError(error, "code-analysis");
    }
  }

  /**
   * Design and architecture assistance
   */
  async design(request: DesignRequest): Promise<ChatResponse> {
    try {
      const depthToEffort = {
        quick: "low",
        standard: "medium",
        deep: "high",
        exhaustive: "high"
      };

      const typePrompts: Record<string, string> = {
        ui: "Design a user interface that is intuitive, accessible, and visually appealing.",
        ux: "Create a user experience design focusing on user journeys, interactions, and usability.",
        architecture: "Design a software architecture that is scalable, maintainable, and follows best practices.",
        database: "Design a database schema that is normalized, efficient, and supports the requirements.",
        api: "Design a RESTful or GraphQL API that is well-structured, documented, and follows conventions.",
        system: "Design a complete system architecture including components, integrations, and infrastructure."
      };

      const systemPrompt = `You are an expert ${request.type} designer. ${typePrompts[request.type]}

Brief: ${request.brief}
${request.constraints?.length ? `\nConstraints:\n${request.constraints.map(c => `- ${c}`).join("\n")}` : ""}
${request.examples?.length ? `\nExamples to consider:\n${request.examples.map(e => `- ${e}`).join("\n")}` : ""}

Provide a ${request.depth || "standard"} level analysis.
${request.outputFormat ? `Format the output as ${request.outputFormat}.` : ""}`;

      // Use reasoning model for complex design tasks
      return await this.reasonWithModel({
        query: `Design request: ${request.brief}`,
        systemPrompt,
        reasoningEffort: depthToEffort[request.depth || "standard"] as any,
        verbosity: request.depth === "exhaustive" ? "high" : "medium"
      }, "gpt-5");
    } catch (error) {
      throw this.handleError(error, "design");
    }
  }

  /**
   * Text generation with style control
   */
  async generateText(request: TextGenerationRequest): Promise<ChatResponse> {
    try {
      const typeSettings: Record<string, any> = {
        creative: { temperature: 0.9, top_p: 0.95, presence_penalty: 0.3 },
        technical: { temperature: 0.3, top_p: 0.9 },
        business: { temperature: 0.5, top_p: 0.9 },
        academic: { temperature: 0.4, top_p: 0.85 },
        marketing: { temperature: 0.7, top_p: 0.9, presence_penalty: 0.2 }
      };

      const lengthTokens = {
        short: 500,
        medium: 1500,
        long: 4000,
        custom: request.maxTokens || 2000
      };

      const settings = typeSettings[request.type] || {};
      const systemPrompt = `You are an expert writer specializing in ${request.type} content.
${request.style ? `Writing style: ${request.style}` : ""}
${request.tone ? `Tone: ${request.tone}` : ""}
${request.examples?.length ? `\nExamples of desired style:\n${request.examples.join("\n\n")}` : ""}

Generate high-quality content that meets these requirements.`;

      return await this.chatWithModel({
        message: request.prompt,
        systemPrompt,
        temperature: request.temperature || settings.temperature || 0.7,
        topP: settings.top_p,
        presencePenalty: settings.presence_penalty,
        maxTokens: lengthTokens[request.length || "medium"]
      }, "gpt-5-chat");
    } catch (error) {
      throw this.handleError(error, "text-generation");
    }
  }

  /**
   * Chain of thought reasoning
   */
  async chainOfThought(request: ChainOfThoughtRequest): Promise<ChatResponse> {
    try {
      const formatPrompts = {
        structured: "Format your response with clear numbered steps and sub-points.",
        narrative: "Provide a flowing narrative that explains your reasoning process.",
        steps: "Break down the solution into discrete, actionable steps."
      };

      const systemPrompt = `You are an expert problem solver. Use chain-of-thought reasoning to solve problems step by step.

Format your response as:
1. **Understanding**: Restate the problem and identify key components
2. **Approach**: Outline your solution strategy
3. **Step-by-Step Solution**: Work through the problem methodically
4. **Verification**: Check your work and validate the solution
5. **Final Answer**: Provide the clear, concise answer

${formatPrompts[request.outputFormat || "structured"]}
${request.requirements?.length ? `\nRequirements:\n${request.requirements.map(r => `- ${r}`).join("\n")}` : ""}
${request.examples?.length ? `\nExamples:\n${request.examples.map((e, i) => `Example ${i + 1}: ${e}`).join("\n")}` : ""}`;

      return await this.reasonWithModel({
        query: request.problem,
        systemPrompt,
        reasoningEffort: request.reasoningEffort || "high",
        verbosity: "high"
      }, request.model || "gpt-5");
    } catch (error) {
      throw this.handleError(error, "chain-of-thought");
    }
  }

  /**
   * Multi-turn conversation management
   */
  async conversation(request: ConversationRequest): Promise<ChatResponse> {
    try {
      const sessionId = request.sessionId || this.generateSessionId();
      
      if (request.resetSession && this.sessions.has(sessionId)) {
        this.sessions.delete(sessionId);
      }

      let session = this.sessions.get(sessionId);
      const model = request.model || this.options.defaultChatModel || "gpt-5-chat";
      
      if (!session) {
        session = {
          id: sessionId,
          messages: [],
          model,
          createdAt: new Date(),
          lastUsed: new Date()
        };
        
        if (request.systemPrompt) {
          session.messages.push({ role: "system", content: request.systemPrompt });
        }
        
        this.sessions.set(sessionId, session);
      }

      session.lastUsed = new Date();
      session.messages.push({ role: "user", content: request.message });

      // Use the appropriate client and parameters based on model
      const config = MODEL_CONFIGS[model];
      let response: ChatResponse;

      if (config?.type === "chat") {
        const client = this.clients.get(model) || this.clients.get("gpt-5-chat")!;
        const params: any = {
          messages: session.messages,
          model: this.getModelName(model),
          max_completion_tokens: Math.min(request.maxTokens || 16384, 16384),
          temperature: request.temperature,
          stream: request.stream
        };

        const result = await client.chat.completions.create(params);
        response = {
          content: result.choices[0]?.message?.content || "",
          model,
          sessionId,
          usage: result.usage ? {
            promptTokens: result.usage.prompt_tokens,
            completionTokens: result.usage.completion_tokens,
            totalTokens: result.usage.total_tokens
          } : undefined
        };
      } else {
        const client = this.clients.get(model) || this.clients.get("gpt-5")!;
        const params: any = {
          messages: session.messages,
          model: this.getModelName(model),
          max_completion_tokens: request.maxTokens || 32768,
          reasoning_effort: request.reasoningEffort
        };

        const result = await client.chat.completions.create(params);
        response = {
          content: result.choices[0]?.message?.content || "",
          model,
          sessionId,
          usage: result.usage ? {
            promptTokens: result.usage.prompt_tokens,
            completionTokens: result.usage.completion_tokens,
            totalTokens: result.usage.total_tokens
          } : undefined
        };
      }

      // Add assistant response to session
      session.messages.push({ role: "assistant", content: response.content });

      // Limit conversation history
      const maxMessages = this.options.maxCompletionTokens ? 40 : 20;
      if (session.messages.length > maxMessages + 1) {
        const systemPrompt = session.messages[0].role === "system" ? session.messages[0] : null;
        const recentMessages = session.messages.slice(-maxMessages);
        session.messages = systemPrompt ? [systemPrompt, ...recentMessages] : recentMessages;
      }

      this.cleanupOldSessions();
      return response;
    } catch (error) {
      throw this.handleError(error, "conversation");
    }
  }

  /**
   * Stream chat responses
   */
  async streamChat(
    request: ChatRequest,
    options: StreamOptions
  ): Promise<void> {
    try {
      const response = await this.chat({ ...request, stream: true });
      
      if (!response.stream) {
        throw new Error("Stream not available");
      }

      let fullResponse = "";
      for await (const chunk of response.stream) {
        const token = chunk.choices[0]?.delta?.content || "";
        if (token) {
          fullResponse += token;
          options.onToken?.(token);
        }
      }

      options.onComplete?.(fullResponse);
    } catch (error) {
      options.onError?.(this.handleError(error, "stream"));
    }
  }

  /**
   * Error handling
   */
  private handleError(error: any, context: string): GPT5Error {
    const gpt5Error: GPT5Error = new Error(
      `GPT-5 Client Error (${context}): ${error?.message || String(error)}`
    ) as GPT5Error;

    gpt5Error.code = error?.code;
    gpt5Error.statusCode = error?.response?.status;
    gpt5Error.model = context;
    gpt5Error.details = error?.response?.data || error;

    console.error(`[GPT5Client] Error in ${context}:`, error);
    return gpt5Error;
  }

  /**
   * Session management helpers
   */
  private generateSessionId(): string {
    return `session-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  private cleanupOldSessions(): void {
    const timeout = (this.options.maxCompletionTokens || 60) * 60 * 1000;
    const cutoff = new Date(Date.now() - timeout);
    
    for (const [id, session] of this.sessions) {
      if (session.lastUsed < cutoff) {
        this.sessions.delete(id);
      }
    }
  }

  clearSessions(): void {
    this.sessions.clear();
  }

  getSessionInfo(sessionId: string): ConversationSession | undefined {
    return this.sessions.get(sessionId);
  }

  listSessions(): Array<{ id: string; messageCount: number; model: string; createdAt: Date; lastUsed: Date }> {
    return Array.from(this.sessions.values()).map(session => ({
      id: session.id,
      messageCount: session.messages.length,
      model: session.model,
      createdAt: session.createdAt,
      lastUsed: session.lastUsed
    }));
  }

  /**
   * Get model information and capabilities
   */
  getModelInfo(model?: string): any {
    if (model && MODEL_CONFIGS[model]) {
      return MODEL_CONFIGS[model];
    }
    return MODEL_CONFIGS;
  }

  /**
   * Explain model selection for a given input
   */
  explainModelSelection(message: string, context?: Record<string, any>): string {
    return this.modelRouter.explainModelSelection(message, context);
  }
}