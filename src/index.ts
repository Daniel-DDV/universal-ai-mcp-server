import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import dotenv from "dotenv";
import { GPT5Client } from "./gpt5-client.js";
import { GPT5ClientOptions, MODEL_CONFIGS } from "./types.js";

// Import Universal AI System (NEW in v3.0)
import { UniversalAIClient } from "./universal-client.js";
import { UniversalAIClientOptions, UniversalProviderType } from "./universal-types.js";

// Load environment variables
dotenv.config();

// Determine provider
const provider = (process.env.API_PROVIDER || "azure").toLowerCase() as "azure" | "openai";

// Validate environment variables based on provider
if (provider === "azure") {
  const requiredEnvVars = [
    "AZURE_OPENAI_API_KEY",
    "AZURE_OPENAI_ENDPOINT",
    "AZURE_OPENAI_DEPLOYMENT_GPT5",
    "AZURE_OPENAI_DEPLOYMENT_GPT5_CHAT"
  ];

  for (const envVar of requiredEnvVars) {
    if (!process.env[envVar]) {
      console.error(`Error: Missing required Azure environment variable: ${envVar}`);
      process.exit(1);
    }
  }
} else if (provider === "openai") {
  if (!process.env.OPENAI_API_KEY) {
    console.error("Error: Missing required OpenAI environment variable: OPENAI_API_KEY");
    process.exit(1);
  }
} else {
  console.error(`Error: Invalid API_PROVIDER: ${provider}. Must be 'azure' or 'openai'`);
  process.exit(1);
}

// Initialize GPT-5 client with dual model support
const gpt5Options: GPT5ClientOptions = {
  provider,
  // Azure configuration
  azureApiKey: process.env.AZURE_OPENAI_API_KEY,
  azureEndpoint: process.env.AZURE_OPENAI_ENDPOINT,
  azureApiVersion: process.env.AZURE_OPENAI_API_VERSION,
  azureDeployments: process.env.AZURE_OPENAI_DEPLOYMENT_GPT5 && process.env.AZURE_OPENAI_DEPLOYMENT_GPT5_CHAT ? {
    gpt5: process.env.AZURE_OPENAI_DEPLOYMENT_GPT5,
    gpt5Chat: process.env.AZURE_OPENAI_DEPLOYMENT_GPT5_CHAT
  } : undefined,
  // OpenAI configuration
  openaiApiKey: process.env.OPENAI_API_KEY,
  openaiBaseUrl: process.env.OPENAI_BASE_URL,
  openaiOrgId: process.env.OPENAI_ORG_ID,
  openaiModels: {
    gpt5: process.env.OPENAI_MODEL_GPT5 || "gpt-5",
    gpt5Chat: process.env.OPENAI_MODEL_GPT5_CHAT || "gpt-5-chat"
  },
  // Common options
  maxCompletionTokens: process.env.MAX_COMPLETION_TOKENS 
    ? parseInt(process.env.MAX_COMPLETION_TOKENS) 
    : 16384,
  enableStreaming: process.env.ENABLE_STREAMING === "true",
  enableModelRouting: process.env.ENABLE_MODEL_ROUTING !== "false",
  defaultChatModel: process.env.DEFAULT_CHAT_MODEL || "gpt-5-chat",
  defaultReasoningModel: process.env.DEFAULT_REASONING_MODEL || "gpt-5"
};

const gpt5Client = new GPT5Client(gpt5Options);

// ============================================================================
// UNIVERSAL AI CLIENT SETUP (NEW in v3.0)
// ============================================================================

// Parse enabled providers
const enabledProviders = (process.env.PROVIDERS_ENABLED || `${provider}`)
  .split(",")
  .map(p => p.trim() as UniversalProviderType);

// Build universal client options
const universalOptions: UniversalAIClientOptions = {
  providers: {},
  routing: {
    strategy: (process.env.ROUTING_STRATEGY as any) || "intelligent",
    enableFallback: process.env.ENABLE_PROVIDER_FALLBACK !== "false",
    fallbackChain: enabledProviders,
    maxRetries: 3,
    retryDelay: 1000
  },
  costManagement: {
    enableTracking: process.env.ENABLE_COST_TRACKING === "true",
    constraints: {
      maxCostPerRequest: parseFloat(process.env.MAX_COST_PER_REQUEST_USD || "1.00"),
      maxDailyCost: parseFloat(process.env.MAX_DAILY_COST_USD || "10.00"),
      maxMonthlyCost: parseFloat(process.env.MAX_MONTHLY_COST_USD || "100.00"),
      alertThresholds: [0.5, 0.8, 0.95]
    },
    alerting: {
      enabled: process.env.ENABLE_COST_ALERTS === "true"
    }
  },
  enableStreaming: process.env.ENABLE_STREAMING === "true",
  enableLogging: process.env.ENABLE_LOGGING === "true",
  logLevel: (process.env.LOG_LEVEL as any) || "info"
};

// Configure existing provider (Azure/OpenAI) for universal client
if (provider === "azure" && process.env.AZURE_OPENAI_API_KEY) {
  universalOptions.providers.azure = {
    apiKey: process.env.AZURE_OPENAI_API_KEY,
    endpoint: process.env.AZURE_OPENAI_ENDPOINT!,
    apiVersion: process.env.AZURE_OPENAI_API_VERSION,
    deployments: {
      "gpt-5": process.env.AZURE_OPENAI_DEPLOYMENT_GPT5!,
      "gpt-5-chat": process.env.AZURE_OPENAI_DEPLOYMENT_GPT5_CHAT!
    }
  };
} else if (provider === "openai" && process.env.OPENAI_API_KEY) {
  universalOptions.providers.openai = {
    apiKey: process.env.OPENAI_API_KEY,
    baseUrl: process.env.OPENAI_BASE_URL,
    orgId: process.env.OPENAI_ORG_ID
  };
}

// Configure xAI provider if enabled
if (enabledProviders.includes("xai") && process.env.XAI_API_KEY) {
  universalOptions.providers.xai = {
    apiKey: process.env.XAI_API_KEY,
    baseUrl: process.env.XAI_BASE_URL,
    enableLiveSearch: process.env.XAI_ENABLE_LIVE_SEARCH === "true",
    searchDepth: (process.env.XAI_SEARCH_DEPTH as any) || "basic"
  };
}

// Configure Google provider if enabled
if (enabledProviders.includes("google") && process.env.GOOGLE_AI_API_KEY) {
  universalOptions.providers.google = {
    apiKey: process.env.GOOGLE_AI_API_KEY,
    projectId: process.env.GOOGLE_PROJECT_ID,
    location: process.env.GOOGLE_LOCATION || "us-central1",
    safetySettings: {
      "HARM_CATEGORY_HARASSMENT": process.env.GOOGLE_SAFETY_HARASSMENT || "BLOCK_MEDIUM_AND_ABOVE",
      "HARM_CATEGORY_HATE_SPEECH": process.env.GOOGLE_SAFETY_HATE_SPEECH || "BLOCK_MEDIUM_AND_ABOVE",
      "HARM_CATEGORY_SEXUALLY_EXPLICIT": process.env.GOOGLE_SAFETY_SEXUALLY_EXPLICIT || "BLOCK_MEDIUM_AND_ABOVE",
      "HARM_CATEGORY_DANGEROUS_CONTENT": process.env.GOOGLE_SAFETY_DANGEROUS_CONTENT || "BLOCK_MEDIUM_AND_ABOVE"
    }
  };
}

// Configure Groq provider if enabled
if (enabledProviders.includes("groq") && process.env.GROQ_API_KEY) {
  universalOptions.providers.groq = {
    apiKey: process.env.GROQ_API_KEY,
    baseUrl: process.env.GROQ_BASE_URL || "https://api.groq.com/openai/v1",
    priorityTier: (process.env.GROQ_PRIORITY_TIER as any) || "free"
  };
}

// Initialize Universal AI Client
const universalClient = new UniversalAIClient(universalOptions);
await universalClient.initialize().catch(error => {
  console.warn("Universal client initialization failed, falling back to legacy mode:", error);
});

// Create MCP server
const server = new McpServer({
  name: "universal-ai-agent",
  version: "3.0.0"
});

// ============================================================================
// SMART ROUTING TOOLS
// ============================================================================

server.registerTool(
  "gpt5_smart",
  {
    title: "GPT-5 Smart Chat (Auto-selects Model)",
    description: "Intelligently routes to GPT-5-chat for conversations or GPT-5 for complex reasoning",
    inputSchema: {
      message: z.string().describe("The message or query"),
      autoRoute: z.boolean().optional().describe("Enable automatic model selection (default: true)"),
      preferredModel: z.enum(["gpt-5", "gpt-5-chat"]).optional().describe("Preferred model if unsure"),
      forceModel: z.enum(["gpt-5", "gpt-5-chat"]).optional().describe("Force specific model"),
      systemPrompt: z.string().optional().describe("System prompt for context"),
      temperature: z.number().min(0).max(2).optional().describe("Temperature (for chat model)"),
      reasoningEffort: z.enum(["minimal", "low", "medium", "high"]).optional().describe("Reasoning effort (for reasoning model)"),
      maxTokens: z.number().positive().optional().describe("Maximum tokens in response")
    }
  },
  async (params) => {
    try {
      const response = await gpt5Client.smartChat({
        message: params.message,
        autoRoute: params.autoRoute !== false,
        preferredModel: params.preferredModel,
        forceModel: params.forceModel,
        systemPrompt: params.systemPrompt,
        temperature: params.temperature,
        reasoningEffort: params.reasoningEffort,
        maxTokens: params.maxTokens
      });

      const modelInfo = MODEL_CONFIGS[response.model];
      return {
        content: [{
          type: "text",
          text: `[Model: ${response.model} - ${modelInfo.description}]\n\n${response.content}`
        }]
      };
    } catch (error) {
      return {
        content: [{
          type: "text",
          text: `Error: ${error instanceof Error ? error.message : String(error)}`
        }],
        isError: true
      };
    }
  }
);

// ============================================================================
// UNIVERSAL AI TOOLS (NEW in v3.0) - Multi-Provider Intelligence
// ============================================================================

server.registerTool(
  "ai_smart",
  {
    title: "Universal AI Smart Chat",
    description: "Intelligently routes across all available AI providers and models for optimal results",
    inputSchema: {
      message: z.string().describe("The message or query"),
      taskType: z.enum(["chat", "reasoning", "code", "creative", "analysis", "multimodal", "research"]).optional().describe("Type of task"),
      priority: z.enum(["speed", "cost", "quality", "privacy"]).optional().describe("Priority for model selection"),
      privacyLevel: z.enum(["public", "private", "local-only"]).optional().describe("Privacy requirements"),
      maxCost: z.number().positive().optional().describe("Maximum cost in USD"),
      maxLatency: z.number().positive().optional().describe("Maximum latency in seconds"),
      temperature: z.number().min(0).max(2).optional().describe("Temperature for creative models"),
      maxTokens: z.number().positive().optional().describe("Maximum tokens in response"),
      sessionId: z.string().optional().describe("Session ID for conversation continuity")
    }
  },
  async (params) => {
    try {
      const response = await universalClient.smartChat({
        message: params.message,
        taskType: params.taskType,
        priority: params.priority,
        privacyLevel: params.privacyLevel,
        maxCost: params.maxCost,
        maxLatency: params.maxLatency,
        temperature: params.temperature,
        maxTokens: params.maxTokens,
        sessionId: params.sessionId
      });

      const modelInfo = `${response.provider}:${response.model}`;
      const costInfo = response.usage?.cost ? ` ($${response.usage.cost.toFixed(4)})` : "";
      const latencyInfo = response.latency ? ` (${response.latency.toFixed(2)}s)` : "";
      
      return {
        content: [{
          type: "text",
          text: `[${modelInfo}${costInfo}${latencyInfo}]\n[${response.modelSelection.reason}]\n\n${response.content}`
        }]
      };
    } catch (error) {
      // Fallback to legacy GPT-5 smart routing
      try {
        const fallbackResponse = await gpt5Client.smartChat({
          message: params.message,
          temperature: params.temperature,
          maxTokens: params.maxTokens
        });
        
        return {
          content: [{
            type: "text",
            text: `[Fallback: ${fallbackResponse.model}]\n\n${fallbackResponse.content}`
          }]
        };
      } catch (fallbackError) {
        return {
          content: [{
            type: "text",
            text: `Error: ${error instanceof Error ? error.message : String(error)}`
          }],
          isError: true
        };
      }
    }
  }
);

server.registerTool(
  "ai_search",
  {
    title: "AI Real-time Search",
    description: "Perform real-time web search using AI models with search capabilities",
    inputSchema: {
      query: z.string().describe("Search query"),
      provider: z.enum(["xai"]).optional().describe("Preferred search provider"),
      searchDepth: z.enum(["basic", "deep"]).optional().describe("Search depth"),
      maxResults: z.number().positive().optional().describe("Maximum number of results")
    }
  },
  async (params) => {
    try {
      const response = await universalClient.search({
        query: params.query,
        provider: params.provider,
        searchDepth: params.searchDepth,
        maxResults: params.maxResults
      });

      return {
        content: [{
          type: "text",
          text: `[Search: ${response.provider}:${response.model}]\n\n${response.content}`
        }]
      };
    } catch (error) {
      return {
        content: [{
          type: "text",
          text: `Error: ${error instanceof Error ? error.message : String(error)}\n\nNote: Real-time search requires xAI Grok provider to be configured.`
        }],
        isError: true
      };
    }
  }
);

server.registerTool(
  "ai_usage_report",
  {
    title: "AI Usage & Cost Report",
    description: "Get detailed usage and cost analytics for AI requests",
    inputSchema: {
      timeframe: z.object({
        start: z.string().describe("Start date (ISO format)"),
        end: z.string().describe("End date (ISO format)")
      }).optional().describe("Timeframe for report (defaults to last 30 days)")
    }
  },
  async (params) => {
    try {
      const now = new Date();
      const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      
      const timeframe = params.timeframe ? {
        start: new Date(params.timeframe.start),
        end: new Date(params.timeframe.end)
      } : {
        start: thirtyDaysAgo,
        end: now
      };

      const report = universalClient.getUsageReport(timeframe);
      const status = universalClient.getSpendingStatus();
      
      let reportText = `# AI Usage Report\n\n`;
      reportText += `**Period:** ${timeframe.start.toLocaleDateString()} - ${timeframe.end.toLocaleDateString()}\n\n`;
      reportText += `## Cost Summary\n`;
      reportText += `- **Total:** $${report.totalCost.toFixed(4)}\n`;
      reportText += `- **Requests:** ${report.requestCount.toLocaleString()}\n`;
      reportText += `- **Today:** $${status.today.toFixed(4)}\n`;
      reportText += `- **This Month:** $${status.thisMonth.toFixed(4)}\n\n`;
      
      if (Object.keys(report.costByProvider).length > 0) {
        reportText += `## Cost by Provider\n`;
        Object.entries(report.costByProvider)
          .sort(([,a], [,b]) => b - a)
          .forEach(([provider, cost]) => {
            const percentage = (cost / report.totalCost * 100).toFixed(1);
            reportText += `- **${provider.toUpperCase()}:** $${cost.toFixed(4)} (${percentage}%)\n`;
          });
        reportText += `\n`;
      }

      return {
        content: [{
          type: "text",
          text: reportText
        }]
      };
    } catch (error) {
      return {
        content: [{
          type: "text",
          text: `Cost tracking not available: ${error instanceof Error ? error.message : String(error)}`
        }],
        isError: true
      };
    }
  }
);

server.registerTool(
  "ai_image_generate",
  {
    title: "AI Image Generation",
    description: "Generate images using available AI models (DALL-E 3, Grok-2-Image)",
    inputSchema: {
      prompt: z.string().describe("Image generation prompt"),
      provider: z.enum(["azure", "openai", "xai"]).optional().describe("Preferred provider for image generation"),
      model: z.string().optional().describe("Specific model (dall-e-3, grok-2-image)"),
      size: z.enum(["256x256", "512x512", "1024x1024", "1792x1024", "1024x1792"]).optional().describe("Image size"),
      quality: z.enum(["standard", "hd"]).optional().describe("Image quality"),
      style: z.enum(["vivid", "natural"]).optional().describe("Image style"),
      n: z.number().min(1).max(4).optional().describe("Number of images to generate")
    }
  },
  async (params) => {
    try {
      const response = await universalClient.generateImage({
        prompt: params.prompt,
        provider: params.provider,
        model: params.model,
        size: params.size,
        quality: params.quality,
        style: params.style,
        n: params.n
      });

      const costInfo = response.usage?.cost ? ` ($${response.usage.cost.toFixed(4)})` : "";
      
      return {
        content: [{
          type: "text",
          text: `[Image Generated: ${response.provider}:${response.model}${costInfo}]\n\n${response.content}`
        }]
      };
    } catch (error) {
      return {
        content: [{
          type: "text",
          text: `Error: ${error instanceof Error ? error.message : String(error)}\n\nNote: Image generation requires DALL-E 3 (Azure/OpenAI) or Grok-2-Image (xAI) to be configured.`
        }],
        isError: true
      };
    }
  }
);

server.registerTool(
  "ai_multimodal",
  {
    title: "AI Multimodal Analysis",
    description: "Analyze images, documents, or mixed content using multimodal AI models",
    inputSchema: {
      message: z.string().describe("Your question or instruction about the content"),
      imageUrl: z.string().optional().describe("URL or base64 data URL of image to analyze"),
      provider: z.enum(["azure", "openai", "google"]).optional().describe("Preferred multimodal provider"),
      model: z.string().optional().describe("Specific model (gpt-4o, gpt-5-chat, gemini-2.5-pro)"),
      temperature: z.number().min(0).max(2).optional().describe("Temperature for response generation"),
      maxTokens: z.number().positive().optional().describe("Maximum tokens in response")
    }
  },
  async (params) => {
    try {
      const messages: any[] = [];
      
      if (params.imageUrl) {
        messages.push({
          role: "user",
          content: [
            { type: "text", text: params.message },
            { type: "image_url", image_url: { url: params.imageUrl } }
          ]
        });
      } else {
        messages.push({
          role: "user",
          content: params.message
        });
      }

      // Use smart routing if no provider specified
      if (!params.provider || !params.model) {
        const response = await universalClient.smartChat({
          message: params.message,
          taskType: "multimodal",
          priority: "quality",
          temperature: params.temperature,
          maxTokens: params.maxTokens
        });

        return {
          content: [{
            type: "text",
            text: `[Multimodal: ${response.provider}:${response.model}]\n\n${response.content}`
          }]
        };
      } else {
        const response = await universalClient.chat({
          provider: params.provider,
          model: params.model || "gpt-4o",
          messages,
          temperature: params.temperature,
          maxTokens: params.maxTokens
        });

        return {
          content: [{
            type: "text",
            text: `[Multimodal: ${response.provider}:${response.model}]\n\n${response.content}`
          }]
        };
      }
    } catch (error) {
      return {
        content: [{
          type: "text",
          text: `Error: ${error instanceof Error ? error.message : String(error)}\n\nNote: Multimodal analysis requires GPT-4o (Azure/OpenAI) or Gemini models (Google) to be configured.`
        }],
        isError: true
      };
    }
  }
);

server.registerTool(
  "ai_best_for",
  {
    title: "AI Model Recommendation",
    description: "Get recommendation for the optimal model for a specific task",
    inputSchema: {
      task: z.string().describe("Description of the task you want to perform"),
      constraints: z.object({
        maxCost: z.number().positive().optional(),
        maxLatency: z.number().positive().optional(),
        privacyLevel: z.enum(["public", "private", "local-only"]).optional(),
        requiredCapabilities: z.array(z.string()).optional()
      }).optional().describe("Constraints for model selection")
    }
  },
  async (params) => {
    try {
      const availableModels = universalClient.getAvailableModels();
      
      let recommendationText = `# AI Model Recommendation\n\n`;
      recommendationText += `**Task:** ${params.task}\n\n`;
      
      recommendationText += `## 📋 Available Providers\n\n`;
      availableModels.forEach(provider => {
        recommendationText += `**${provider.provider.toUpperCase()}:** ${provider.models.join(", ")}\n`;
      });
      
      // Add recommendations based on task keywords
      recommendationText += `\n## 💡 Recommendations\n\n`;
      
      const taskLower = params.task.toLowerCase();
      
      if (taskLower.includes("fast") || taskLower.includes("quick") || taskLower.includes("instant")) {
        recommendationText += `🚀 **For Speed:** Try Groq models (llama-3.3-70b-versatile, gpt-oss-20b) or Gemini Flash\n`;
      }
      
      if (taskLower.includes("cheap") || taskLower.includes("budget") || taskLower.includes("cost")) {
        recommendationText += `💰 **For Cost:** Try Grok-3-Mini, Groq Llama models, or local Ollama models\n`;
      }
      
      if (taskLower.includes("reason") || taskLower.includes("complex") || taskLower.includes("analysis")) {
        recommendationText += `🧠 **For Reasoning:** Try GPT-5, Grok-4, or o3 for maximum analytical capability\n`;
      }
      
      if (taskLower.includes("image") || taskLower.includes("visual") || taskLower.includes("photo")) {
        recommendationText += `🖼️ **For Images:** Try GPT-4o (analysis) or DALL-E 3/Grok-2-Image (generation)\n`;
      }
      
      if (taskLower.includes("search") || taskLower.includes("current") || taskLower.includes("recent")) {
        recommendationText += `🔍 **For Real-time Info:** Try Grok-4 with live search enabled\n`;
      }
      
      if (taskLower.includes("private") || taskLower.includes("local") || taskLower.includes("secure")) {
        recommendationText += `🔒 **For Privacy:** Try local Ollama models for complete privacy\n`;
      }

      return {
        content: [{
          type: "text",
          text: recommendationText
        }]
      };
    } catch (error) {
      return {
        content: [{
          type: "text",
          text: `Error: ${error instanceof Error ? error.message : String(error)}`
        }],
        isError: true
      };
    }
  }
);

// ============================================================================
// GPT-5-CHAT SPECIFIC TOOLS (Fast, Creative, Conversational)
// ============================================================================

server.registerTool(
  "gpt5_chat_fast",
  {
    title: "GPT-5-Chat Fast Response",
    description: "Fast conversational AI using GPT-5-chat with full parameter control",
    inputSchema: {
      message: z.string().describe("The message to send"),
      systemPrompt: z.string().optional().describe("System prompt for context"),
      temperature: z.number().min(0).max(2).optional().describe("Controls randomness (0=precise, 2=creative)"),
      topP: z.number().min(0).max(1).optional().describe("Nucleus sampling parameter"),
      presencePenalty: z.number().min(-2).max(2).optional().describe("Encourages new topics"),
      frequencyPenalty: z.number().min(-2).max(2).optional().describe("Reduces repetition"),
      maxTokens: z.number().positive().optional().describe("Maximum tokens in response"),
      responseFormat: z.enum(["text", "json_object"]).optional().describe("Response format"),
      seed: z.number().optional().describe("Seed for reproducible outputs")
    }
  },
  async (params) => {
    try {
      const response = await gpt5Client.chat({
        message: params.message,
        systemPrompt: params.systemPrompt,
        temperature: params.temperature,
        topP: params.topP,
        presencePenalty: params.presencePenalty,
        frequencyPenalty: params.frequencyPenalty,
        maxTokens: params.maxTokens,
        responseFormat: params.responseFormat,
        seed: params.seed
      });

      return {
        content: [{
          type: "text",
          text: response.content
        }]
      };
    } catch (error) {
      return {
        content: [{
          type: "text",
          text: `Error: ${error instanceof Error ? error.message : String(error)}`
        }],
        isError: true
      };
    }
  }
);

server.registerTool(
  "gpt5_chat_creative",
  {
    title: "GPT-5-Chat Creative Writing",
    description: "Optimized for creative writing with high temperature and presence penalty",
    inputSchema: {
      prompt: z.string().describe("Creative writing prompt"),
      style: z.string().optional().describe("Writing style (e.g., poetic, narrative, descriptive)"),
      temperature: z.number().min(0.7).max(2).optional().describe("Creativity level (default: 0.9)"),
      maxTokens: z.number().positive().optional().describe("Maximum length")
    }
  },
  async (params) => {
    try {
      const response = await gpt5Client.chat({
        message: params.prompt,
        systemPrompt: `You are a creative writer. ${params.style ? `Style: ${params.style}` : ""}`,
        temperature: params.temperature || 0.9,
        topP: 0.95,
        presencePenalty: 0.3,
        frequencyPenalty: 0.3,
        maxTokens: params.maxTokens || 4000
      });

      return {
        content: [{
          type: "text",
          text: response.content
        }]
      };
    } catch (error) {
      return {
        content: [{
          type: "text",
          text: `Error: ${error instanceof Error ? error.message : String(error)}`
        }],
        isError: true
      };
    }
  }
);

// ============================================================================
// GPT-5 REASONING TOOLS (Complex Analysis, Deep Thinking)
// ============================================================================

server.registerTool(
  "gpt5_reasoning",
  {
    title: "GPT-5 Deep Reasoning",
    description: "Advanced reasoning model for complex analysis and problem-solving",
    inputSchema: {
      query: z.string().describe("The problem or query to analyze"),
      context: z.string().optional().describe("Additional context"),
      reasoningEffort: z.enum(["minimal", "low", "medium", "high"]).optional()
        .describe("Depth of reasoning (default: medium)"),
      verbosity: z.enum(["low", "medium", "high"]).optional()
        .describe("Output detail level (default: medium)"),
      maxTokens: z.number().positive().optional().describe("Maximum tokens")
    }
  },
  async (params) => {
    try {
      const response = await gpt5Client.reason({
        query: params.query,
        context: params.context,
        reasoningEffort: params.reasoningEffort || "medium",
        verbosity: params.verbosity || "medium",
        maxTokens: params.maxTokens
      });

      return {
        content: [{
          type: "text",
          text: response.content
        }]
      };
    } catch (error) {
      return {
        content: [{
          type: "text",
          text: `Error: ${error instanceof Error ? error.message : String(error)}`
        }],
        isError: true
      };
    }
  }
);

server.registerTool(
  "gpt5_chain_of_thought",
  {
    title: "GPT-5 Chain of Thought",
    description: "Step-by-step reasoning for complex problems",
    inputSchema: {
      problem: z.string().describe("The problem to solve"),
      requirements: z.array(z.string()).optional().describe("Specific requirements"),
      examples: z.array(z.string()).optional().describe("Examples to guide reasoning"),
      outputFormat: z.enum(["structured", "narrative", "steps"]).optional()
        .describe("Output format (default: structured)"),
      reasoningEffort: z.enum(["minimal", "low", "medium", "high"]).optional()
        .describe("Reasoning depth (default: high)")
    }
  },
  async (params) => {
    try {
      const response = await gpt5Client.chainOfThought({
        problem: params.problem,
        requirements: params.requirements,
        examples: params.examples,
        outputFormat: params.outputFormat || "structured",
        reasoningEffort: params.reasoningEffort || "high"
      });

      return {
        content: [{
          type: "text",
          text: response.content
        }]
      };
    } catch (error) {
      return {
        content: [{
          type: "text",
          text: `Error: ${error instanceof Error ? error.message : String(error)}`
        }],
        isError: true
      };
    }
  }
);

// ============================================================================
// CODING TOOLS
// ============================================================================

server.registerTool(
  "gpt5_code",
  {
    title: "GPT-5 Code Assistant",
    description: "Comprehensive code analysis, generation, and optimization",
    inputSchema: {
      code: z.string().describe("The code to analyze or prompt for generation"),
      task: z.enum(["review", "optimize", "debug", "explain", "refactor", "test", "document"])
        .describe("Task to perform"),
      language: z.string().optional().describe("Programming language"),
      context: z.string().optional().describe("Additional context"),
      model: z.enum(["gpt-5", "gpt-5-chat"]).optional()
        .describe("Model to use (auto-selected by default)"),
      reasoningEffort: z.enum(["minimal", "low", "medium", "high"]).optional()
        .describe("For reasoning model (default: high)")
    }
  },
  async (params) => {
    try {
      const response = await gpt5Client.analyzeCode({
        code: params.code,
        task: params.task,
        language: params.language,
        context: params.context,
        model: params.model,
        reasoningEffort: params.reasoningEffort
      });

      return {
        content: [{
          type: "text",
          text: `[Task: ${params.task}${params.language ? ` | Language: ${params.language}` : ""} | Model: ${response.model}]\n\n${response.content}`
        }]
      };
    } catch (error) {
      return {
        content: [{
          type: "text",
          text: `Error: ${error instanceof Error ? error.message : String(error)}`
        }],
        isError: true
      };
    }
  }
);

server.registerTool(
  "gpt5_code_generate",
  {
    title: "GPT-5 Code Generation",
    description: "Generate code from specifications",
    inputSchema: {
      specification: z.string().describe("What code to generate"),
      language: z.string().describe("Target programming language"),
      framework: z.string().optional().describe("Framework/library to use"),
      style: z.string().optional().describe("Coding style guidelines"),
      includeTests: z.boolean().optional().describe("Include unit tests"),
      includeComments: z.boolean().optional().describe("Include detailed comments")
    }
  },
  async (params) => {
    try {
      const prompt = `Generate ${params.language} code for: ${params.specification}
${params.framework ? `\nFramework: ${params.framework}` : ""}
${params.style ? `\nStyle: ${params.style}` : ""}
${params.includeTests ? "\nInclude comprehensive unit tests" : ""}
${params.includeComments ? "\nInclude detailed comments" : ""}`;

      const response = await gpt5Client.reason({
        query: prompt,
        systemPrompt: "You are an expert programmer. Generate clean, efficient, production-ready code.",
        reasoningEffort: "high",
        verbosity: "high"
      });

      return {
        content: [{
          type: "text",
          text: response.content
        }]
      };
    } catch (error) {
      return {
        content: [{
          type: "text",
          text: `Error: ${error instanceof Error ? error.message : String(error)}`
        }],
        isError: true
      };
    }
  }
);

// ============================================================================
// DESIGN TOOLS
// ============================================================================

server.registerTool(
  "gpt5_design",
  {
    title: "GPT-5 Design Assistant",
    description: "UI/UX, architecture, database, and system design",
    inputSchema: {
      brief: z.string().describe("Design brief or requirements"),
      type: z.enum(["ui", "ux", "architecture", "database", "api", "system"])
        .describe("Type of design needed"),
      constraints: z.array(z.string()).optional().describe("Design constraints"),
      examples: z.array(z.string()).optional().describe("Reference examples"),
      outputFormat: z.enum(["markdown", "json", "yaml"]).optional()
        .describe("Output format (default: markdown)"),
      depth: z.enum(["quick", "standard", "deep", "exhaustive"]).optional()
        .describe("Analysis depth (default: standard)")
    }
  },
  async (params) => {
    try {
      const response = await gpt5Client.design({
        brief: params.brief,
        type: params.type,
        constraints: params.constraints,
        examples: params.examples,
        outputFormat: params.outputFormat || "markdown",
        depth: params.depth || "standard"
      });

      return {
        content: [{
          type: "text",
          text: `[Design Type: ${params.type} | Depth: ${params.depth || "standard"}]\n\n${response.content}`
        }]
      };
    } catch (error) {
      return {
        content: [{
          type: "text",
          text: `Error: ${error instanceof Error ? error.message : String(error)}`
        }],
        isError: true
      };
    }
  }
);

// ============================================================================
// TEXT GENERATION TOOLS
// ============================================================================

server.registerTool(
  "gpt5_write",
  {
    title: "GPT-5 Text Generation",
    description: "Generate various types of text content with style control",
    inputSchema: {
      prompt: z.string().describe("What to write about"),
      type: z.enum(["creative", "technical", "business", "academic", "marketing"])
        .describe("Content type"),
      style: z.string().optional().describe("Writing style"),
      tone: z.string().optional().describe("Tone of voice"),
      length: z.enum(["short", "medium", "long", "custom"]).optional()
        .describe("Content length (default: medium)"),
      temperature: z.number().min(0).max(2).optional().describe("Creativity level"),
      examples: z.array(z.string()).optional().describe("Style examples"),
      maxTokens: z.number().positive().optional().describe("Custom max tokens")
    }
  },
  async (params) => {
    try {
      const response = await gpt5Client.generateText({
        prompt: params.prompt,
        type: params.type,
        style: params.style,
        tone: params.tone,
        length: params.length || "medium",
        temperature: params.temperature,
        examples: params.examples,
        maxTokens: params.maxTokens
      });

      return {
        content: [{
          type: "text",
          text: response.content
        }]
      };
    } catch (error) {
      return {
        content: [{
          type: "text",
          text: `Error: ${error instanceof Error ? error.message : String(error)}`
        }],
        isError: true
      };
    }
  }
);

// ============================================================================
// CONVERSATION MANAGEMENT
// ============================================================================

server.registerTool(
  "gpt5_conversation",
  {
    title: "GPT-5 Multi-turn Conversation",
    description: "Stateful conversations with context retention",
    inputSchema: {
      message: z.string().describe("Message to send"),
      sessionId: z.string().optional().describe("Session ID for continuing conversation"),
      model: z.enum(["gpt-5", "gpt-5-chat"]).optional().describe("Model to use"),
      systemPrompt: z.string().optional().describe("System prompt for new sessions"),
      resetSession: z.boolean().optional().describe("Reset the session"),
      temperature: z.number().min(0).max(2).optional().describe("For chat model"),
      reasoningEffort: z.enum(["minimal", "low", "medium", "high"]).optional().describe("For reasoning model")
    }
  },
  async (params) => {
    try {
      const response = await gpt5Client.conversation({
        message: params.message,
        sessionId: params.sessionId,
        model: params.model,
        systemPrompt: params.systemPrompt,
        resetSession: params.resetSession,
        temperature: params.temperature,
        reasoningEffort: params.reasoningEffort
      });

      return {
        content: [{
          type: "text",
          text: `[Session: ${response.sessionId} | Model: ${response.model}]\n\n${response.content}`
        }]
      };
    } catch (error) {
      return {
        content: [{
          type: "text",
          text: `Error: ${error instanceof Error ? error.message : String(error)}`
        }],
        isError: true
      };
    }
  }
);

server.registerTool(
  "gpt5_list_sessions",
  {
    title: "List Conversation Sessions",
    description: "List all active conversation sessions",
    inputSchema: {}
  },
  async () => {
    try {
      const sessions = gpt5Client.listSessions();
      
      if (sessions.length === 0) {
        return {
          content: [{
            type: "text",
            text: "No active conversation sessions."
          }]
        };
      }

      const sessionInfo = sessions.map(s => 
        `- ${s.id}: ${s.messageCount} messages | Model: ${s.model} | Created: ${s.createdAt.toISOString()} | Last used: ${s.lastUsed.toISOString()}`
      ).join("\n");

      return {
        content: [{
          type: "text",
          text: `Active sessions (${sessions.length}):\n${sessionInfo}`
        }]
      };
    } catch (error) {
      return {
        content: [{
          type: "text",
          text: `Error: ${error instanceof Error ? error.message : String(error)}`
        }],
        isError: true
      };
    }
  }
);

server.registerTool(
  "gpt5_clear_sessions",
  {
    title: "Clear All Sessions",
    description: "Clear all conversation sessions",
    inputSchema: {}
  },
  async () => {
    try {
      gpt5Client.clearSessions();
      return {
        content: [{
          type: "text",
          text: "All conversation sessions have been cleared."
        }]
      };
    } catch (error) {
      return {
        content: [{
          type: "text",
          text: `Error: ${error instanceof Error ? error.message : String(error)}`
        }],
        isError: true
      };
    }
  }
);

// ============================================================================
// UTILITY TOOLS
// ============================================================================

server.registerTool(
  "gpt5_explain_routing",
  {
    title: "Explain Model Routing",
    description: "Explain why a specific model would be selected for a given input",
    inputSchema: {
      message: z.string().describe("The message to analyze"),
      context: z.record(z.any()).optional().describe("Additional context")
    }
  },
  async (params) => {
    try {
      const explanation = gpt5Client.explainModelSelection(params.message, params.context);
      return {
        content: [{
          type: "text",
          text: explanation
        }]
      };
    } catch (error) {
      return {
        content: [{
          type: "text",
          text: `Error: ${error instanceof Error ? error.message : String(error)}`
        }],
        isError: true
      };
    }
  }
);

server.registerTool(
  "gpt5_model_info",
  {
    title: "Get Model Information",
    description: "Get capabilities and parameters for GPT-5 models",
    inputSchema: {
      model: z.enum(["gpt-5", "gpt-5-chat", "all"]).optional()
        .describe("Model to get info for (default: all)")
    }
  },
  async (params) => {
    try {
      const info = params.model === "all" || !params.model 
        ? gpt5Client.getModelInfo()
        : gpt5Client.getModelInfo(params.model);
      
      return {
        content: [{
          type: "text",
          text: JSON.stringify(info, null, 2)
        }]
      };
    } catch (error) {
      return {
        content: [{
          type: "text",
          text: `Error: ${error instanceof Error ? error.message : String(error)}`
        }],
        isError: true
      };
    }
  }
);

// ============================================================================
// SPECIALIZED TOOLS
// ============================================================================

server.registerTool(
  "gpt5_brainstorm",
  {
    title: "GPT-5 Brainstorming",
    description: "Generate creative ideas and solutions",
    inputSchema: {
      topic: z.string().describe("Topic to brainstorm about"),
      numberOfIdeas: z.number().min(1).max(20).optional().describe("Number of ideas (default: 5)"),
      constraints: z.array(z.string()).optional().describe("Constraints or requirements"),
      perspective: z.string().optional().describe("Perspective to consider")
    }
  },
  async (params) => {
    try {
      const prompt = `Brainstorm ${params.numberOfIdeas || 5} creative ideas for: ${params.topic}
${params.constraints?.length ? `\nConstraints:\n${params.constraints.map(c => `- ${c}`).join("\n")}` : ""}
${params.perspective ? `\nPerspective: ${params.perspective}` : ""}

Provide diverse, innovative ideas with brief explanations.`;

      const response = await gpt5Client.chat({
        message: prompt,
        systemPrompt: "You are a creative brainstorming expert. Generate unique, practical, and innovative ideas.",
        temperature: 1.0,
        topP: 0.95,
        presencePenalty: 0.5
      });

      return {
        content: [{
          type: "text",
          text: response.content
        }]
      };
    } catch (error) {
      return {
        content: [{
          type: "text",
          text: `Error: ${error instanceof Error ? error.message : String(error)}`
        }],
        isError: true
      };
    }
  }
);

server.registerTool(
  "gpt5_translate",
  {
    title: "GPT-5 Translation",
    description: "Translate text between languages with context awareness",
    inputSchema: {
      text: z.string().describe("Text to translate"),
      targetLanguage: z.string().describe("Target language"),
      sourceLanguage: z.string().optional().describe("Source language (auto-detect if not specified)"),
      style: z.enum(["formal", "informal", "technical", "literary"]).optional()
        .describe("Translation style (default: formal)"),
      preserveFormatting: z.boolean().optional().describe("Preserve original formatting")
    }
  },
  async (params) => {
    try {
      const prompt = `Translate the following text to ${params.targetLanguage}:
${params.sourceLanguage ? `Source language: ${params.sourceLanguage}` : ""}
Style: ${params.style || "formal"}
${params.preserveFormatting ? "Preserve original formatting." : ""}

Text to translate:
${params.text}`;

      const response = await gpt5Client.chat({
        message: prompt,
        systemPrompt: "You are an expert translator. Provide accurate, natural-sounding translations that preserve meaning and nuance.",
        temperature: 0.3
      });

      return {
        content: [{
          type: "text",
          text: response.content
        }]
      };
    } catch (error) {
      return {
        content: [{
          type: "text",
          text: `Error: ${error instanceof Error ? error.message : String(error)}`
        }],
        isError: true
      };
    }
  }
);

server.registerTool(
  "gpt5_summarize",
  {
    title: "GPT-5 Summarization",
    description: "Summarize long text with various styles",
    inputSchema: {
      text: z.string().describe("Text to summarize"),
      style: z.enum(["brief", "detailed", "bullet-points", "executive", "technical"]).optional()
        .describe("Summary style (default: brief)"),
      maxLength: z.number().positive().optional().describe("Maximum summary length in tokens"),
      keyPoints: z.number().min(1).max(10).optional().describe("Number of key points to extract")
    }
  },
  async (params) => {
    try {
      const stylePrompts = {
        brief: "Provide a concise summary in 2-3 sentences.",
        detailed: "Provide a comprehensive summary covering all major points.",
        "bullet-points": "Summarize using clear bullet points.",
        executive: "Provide an executive summary suitable for decision-makers.",
        technical: "Provide a technical summary focusing on specifications and details."
      };

      const prompt = `Summarize the following text:
${stylePrompts[params.style || "brief"]}
${params.keyPoints ? `\nExtract ${params.keyPoints} key points.` : ""}

Text:
${params.text}`;

      const response = await gpt5Client.chat({
        message: prompt,
        systemPrompt: "You are an expert at creating clear, accurate summaries.",
        temperature: 0.3,
        maxTokens: params.maxLength
      });

      return {
        content: [{
          type: "text",
          text: response.content
        }]
      };
    } catch (error) {
      return {
        content: [{
          type: "text",
          text: `Error: ${error instanceof Error ? error.message : String(error)}`
        }],
        isError: true
      };
    }
  }
);

// Main function to start the server
async function main() {
  console.log("Starting GPT-5 MCP Agent Server v2.0...");
  console.log(`Provider: ${provider.toUpperCase()}`);
  
  if (provider === "azure") {
    console.log(`Endpoint: ${gpt5Options.azureEndpoint}`);
    console.log(`Models: GPT-5 (${gpt5Options.azureDeployments?.gpt5}), GPT-5-Chat (${gpt5Options.azureDeployments?.gpt5Chat})`);
  } else {
    console.log(`OpenAI API`);
    console.log(`Models: GPT-5 (${gpt5Options.openaiModels?.gpt5}), GPT-5-Chat (${gpt5Options.openaiModels?.gpt5Chat})`);
  }
  
  console.log(`Auto-routing: ${gpt5Options.enableModelRouting ? "Enabled" : "Disabled"}`);
  
  const transport = new StdioServerTransport();
  
  transport.onerror = (error) => {
    console.error("Transport error:", error);
  };

  transport.onclose = () => {
    console.log("Connection closed");
    process.exit(0);
  };

  await server.connect(transport);
  console.log("GPT-5 MCP Agent Server is running and ready for connections");
}

// Handle graceful shutdown
process.on("SIGINT", () => {
  console.log("\nShutting down GPT-5 MCP Agent Server...");
  gpt5Client.clearSessions();
  process.exit(0);
});

process.on("SIGTERM", () => {
  console.log("\nShutting down GPT-5 MCP Agent Server...");
  gpt5Client.clearSessions();
  process.exit(0);
});

// Start the server
main().catch((error) => {
  console.error("Failed to start server:", error);
  process.exit(1);
});