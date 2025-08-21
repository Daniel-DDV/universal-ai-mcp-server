# GPT-5 MCP Server - Complete Tool Reference

## Model Specifications

| Model | Context Input | Max Output | Type | Best For |
|-------|--------------|------------|------|----------|
| **GPT-5** | 272k tokens | 128k tokens | Reasoning | Complex analysis, problem-solving |
| **GPT-5-Chat** | 128k tokens | 16k tokens | Chat | Conversations, creative content |

## Available MCP Tools (Actual Implementation)

### 1. `gpt5_smart`
**Purpose**: Intelligently routes to GPT-5-chat for conversations or GPT-5 for complex reasoning

**Parameters**:
- `message` (string, required): The message or query
- `systemPrompt` (string, optional): System prompt for context
- `autoRoute` (boolean, optional): Enable automatic model selection (default: true)
- `forceModel` (string, optional): Force specific model ("gpt-5" or "gpt-5-chat")
- `preferredModel` (string, optional): Preferred model if unsure
- `maxTokens` (number, optional): Maximum tokens in response
- `temperature` (number, optional): Temperature for chat model
- `reasoningEffort` (string, optional): For reasoning model ("minimal", "low", "medium", "high")

---

### 2. `gpt5_chat_fast`
**Purpose**: Fast conversational AI using GPT-5-chat with full parameter control

**Parameters**:
- `message` (string, required): The message to send
- `systemPrompt` (string, optional): System prompt for context
- `temperature` (number, optional): Controls randomness (0-2, default: 0.7)
- `maxTokens` (number, optional): Maximum tokens (capped at 16384)
- `topP` (number, optional): Nucleus sampling (0-1)
- `presencePenalty` (number, optional): Encourages new topics (-2 to 2)
- `frequencyPenalty` (number, optional): Reduces repetition (-2 to 2)
- `responseFormat` (string, optional): "text" or "json_object"
- `seed` (number, optional): For reproducible outputs

---

### 3. `gpt5_chat_creative`
**Purpose**: Optimized for creative writing with high temperature

**Parameters**:
- `prompt` (string, required): Creative writing prompt
- `style` (string, optional): Writing style (e.g., "poetic", "narrative")
- `temperature` (number, optional): Creativity level (0.7-2, default: 0.9)
- `maxTokens` (number, optional): Maximum length

---

### 4. `gpt5_reasoning`
**Purpose**: Advanced reasoning model for complex analysis

**Parameters**:
- `query` (string, required): The problem or query to analyze
- `context` (string, optional): Additional context
- `reasoningEffort` (string, optional): "minimal", "low", "medium", "high" (default: "medium")
- `verbosity` (string, optional): "low", "medium", "high" (default: "medium")
- `maxTokens` (number, optional): Maximum tokens

---

### 5. `gpt5_chain_of_thought`
**Purpose**: Step-by-step reasoning for complex problems

**Parameters**:
- `problem` (string, required): The problem to solve
- `requirements` (array, optional): Specific requirements
- `examples` (array, optional): Examples to guide reasoning
- `outputFormat` (string, optional): "structured", "narrative", "steps" (default: "structured")
- `reasoningEffort` (string, optional): Reasoning depth (default: "high")

---

### 6. `gpt5_code`
**Purpose**: Comprehensive code analysis, generation, and optimization

**Parameters**:
- `code` (string, required): The code to analyze or prompt
- `task` (string, required): "review", "optimize", "debug", "explain", "refactor", "test", "document"
- `language` (string, optional): Programming language
- `context` (string, optional): Additional context
- `model` (string, optional): Model to use (auto-selected by default)
- `reasoningEffort` (string, optional): For reasoning model (default: "high")

---

### 7. `gpt5_code_generate`
**Purpose**: Generate code from specifications

**Parameters**:
- `specification` (string, required): What code to generate
- `language` (string, required): Target programming language
- `framework` (string, optional): Framework/library to use
- `style` (string, optional): Coding style guidelines
- `includeComments` (boolean, optional): Include detailed comments
- `includeTests` (boolean, optional): Include unit tests

---

### 8. `gpt5_design`
**Purpose**: UI/UX, architecture, database, and system design

**Parameters**:
- `brief` (string, required): Design brief or requirements
- `type` (string, required): "ui", "ux", "architecture", "database", "api", "system"
- `constraints` (array, optional): Design constraints
- `examples` (array, optional): Reference examples
- `depth` (string, optional): "quick", "standard", "deep", "exhaustive" (default: "standard")
- `outputFormat` (string, optional): "markdown", "json", "yaml" (default: "markdown")

---

### 9. `gpt5_write`
**Purpose**: Generate various types of text content

**Parameters**:
- `prompt` (string, required): What to write about
- `type` (string, required): "creative", "technical", "business", "academic", "marketing"
- `style` (string, optional): Writing style
- `tone` (string, optional): Tone of voice
- `length` (string, optional): "short", "medium", "long", "custom" (default: "medium")
- `maxTokens` (number, optional): Custom max tokens
- `temperature` (number, optional): Creativity level
- `examples` (array, optional): Style examples

---

### 10. `gpt5_conversation`
**Purpose**: Stateful conversations with context retention

**Parameters**:
- `message` (string, required): Message to send
- `sessionId` (string, optional): Session ID for continuing conversation
- `systemPrompt` (string, optional): System prompt for new sessions
- `model` (string, optional): "gpt-5" or "gpt-5-chat"
- `resetSession` (boolean, optional): Reset the session
- `temperature` (number, optional): For chat model
- `reasoningEffort` (string, optional): For reasoning model

---

### 11. `gpt5_list_sessions`
**Purpose**: List all active conversation sessions

**Parameters**: None

**Returns**: Array of active sessions with details

---

### 12. `gpt5_clear_sessions`
**Purpose**: Clear all conversation sessions

**Parameters**: None

**Returns**: Confirmation of cleared sessions

---

### 13. `gpt5_explain_routing`
**Purpose**: Explain why a specific model would be selected

**Parameters**:
- `message` (string, required): The message to analyze
- `context` (object, optional): Additional context

**Returns**: Model selection reasoning and confidence

---

### 14. `gpt5_model_info`
**Purpose**: Get capabilities and parameters for GPT-5 models

**Parameters**:
- `model` (string, optional): "gpt-5", "gpt-5-chat", or "all" (default: "all")

**Returns**: Model specifications and capabilities

---

### 15. `gpt5_brainstorm`
**Purpose**: Generate creative ideas and solutions

**Parameters**:
- `topic` (string, required): Topic to brainstorm about
- `numberOfIdeas` (number, optional): Number of ideas (1-20, default: 5)
- `constraints` (array, optional): Constraints or requirements
- `perspective` (string, optional): Perspective to consider

---

### 16. `gpt5_translate`
**Purpose**: Translate text between languages

**Parameters**:
- `text` (string, required): Text to translate
- `targetLanguage` (string, required): Target language
- `sourceLanguage` (string, optional): Source language (auto-detect if not specified)
- `style` (string, optional): "formal", "informal", "technical", "literary" (default: "formal")
- `preserveFormatting` (boolean, optional): Preserve original formatting

---

### 17. `gpt5_summarize`
**Purpose**: Summarize long text with various styles

**Parameters**:
- `text` (string, required): Text to summarize
- `style` (string, optional): "brief", "detailed", "bullet-points", "executive", "technical" (default: "brief")
- `maxLength` (number, optional): Maximum summary length in tokens
- `keyPoints` (number, optional): Number of key points to extract (1-10)

---

## Error Handling

All tools handle errors gracefully and return structured error responses:

```json
{
  "error": "GPT-5 Client Error",
  "message": "Detailed error description",
  "code": "ERROR_CODE"
}
```

Common error codes:
- `MAX_TOKENS_EXCEEDED`: Request exceeds model's token limit
- `INVALID_PARAMETER`: Invalid parameter value
- `MODEL_ERROR`: Model-specific error
- `SESSION_ERROR`: Session management error

---

## Usage Examples

### Smart Routing
```javascript
// Automatically selects GPT-5 for complex reasoning
{
  "tool": "gpt5_smart",
  "arguments": {
    "message": "Analyze the time complexity of this sorting algorithm",
    "autoRoute": true
  }
}
```

### Creative Writing
```javascript
// Uses GPT-5-Chat with high temperature
{
  "tool": "gpt5_chat_creative",
  "arguments": {
    "prompt": "Write a story about AI consciousness",
    "style": "philosophical",
    "temperature": 1.2
  }
}
```

### Code Review
```javascript
// Deep analysis with GPT-5
{
  "tool": "gpt5_code",
  "arguments": {
    "code": "function quickSort(arr) { ... }",
    "task": "review",
    "language": "javascript",
    "reasoningEffort": "high"
  }
}
```

### Stateful Conversation
```javascript
// Maintains context across messages
{
  "tool": "gpt5_conversation",
  "arguments": {
    "message": "Let's discuss microservices",
    "sessionId": "architecture-discussion",
    "model": "gpt-5"
  }
}
```

---

## Best Practices

1. **Use smart routing** - Let `gpt5_smart` choose the model automatically
2. **Respect token limits** - GPT-5-Chat: 16k output, GPT-5: 128k output
3. **Use sessions** - For multi-turn conversations, use `gpt5_conversation`
4. **Clear sessions** - Clean up with `gpt5_clear_sessions` when done
5. **Specify context** - Provide relevant context for better responses
6. **Choose appropriate tools** - Use specialized tools for specific tasks

---

## Performance Characteristics

| Operation | Model | Typical Latency | Token Limit |
|-----------|-------|-----------------|-------------|
| Quick chat | GPT-5-Chat | 1-3 seconds | 16k output |
| Creative writing | GPT-5-Chat | 2-4 seconds | 16k output |
| Complex reasoning | GPT-5 | 5-15 seconds | 128k output |
| Code generation | GPT-5 | 5-20 seconds | 128k output |
| Deep analysis | GPT-5 | 10-30 seconds | 128k output |

---

*API Version: 2.0*
*Last Updated: January 2025*
*Token limits properly enforced*