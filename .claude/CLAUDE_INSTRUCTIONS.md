# GPT-5 MCP Agent Server v2.0 - Claude Code Instructions

## Overview
The GPT-5 MCP Agent Server provides you with access to Azure OpenAI's GPT-5 models directly within Claude Code. This server offers two powerful models with intelligent routing capabilities.

## Available Models

### 1. GPT-5 (Reasoning Model)
- **Context**: 272k tokens input, 128k tokens output
- **Best for**: Complex analysis, deep reasoning, problem-solving
- **Use cases**: 
  - Mathematical problems
  - Code architecture decisions
  - Complex debugging
  - Strategic planning
  - Multi-step reasoning

### 2. GPT-5-Chat (Fast Chat Model)
- **Context**: 128k tokens input, 16k tokens output
- **Best for**: Quick conversations, creative content, general assistance
- **Use cases**:
  - Quick questions
  - Creative writing
  - Documentation
  - General dialogue
  - Rapid iterations

## Available Tools (Actual Implementation)

### Core Tools

1. **gpt5_smart** - Intelligently routes between models
   - Auto-selects the best model based on query complexity
   - Can override with `forceModel` parameter

2. **gpt5_chat_fast** - Fast conversational AI using GPT-5-chat
   - Full parameter control (temperature, top_p, etc.)
   - Optimized for quick responses

3. **gpt5_chat_creative** - Creative writing optimized
   - High temperature settings
   - Ideal for creative content

4. **gpt5_reasoning** - Advanced reasoning model
   - Deep analysis and problem-solving
   - Configurable reasoning effort

5. **gpt5_chain_of_thought** - Step-by-step reasoning
   - Structured problem solving
   - Various output formats

### Specialized Tools

6. **gpt5_code** - Code analysis and optimization
   - Review, optimize, debug, explain, refactor
   - Supports multiple languages

7. **gpt5_code_generate** - Generate code from specifications
   - Include tests and comments
   - Framework-specific generation

8. **gpt5_design** - System and UI/UX design
   - Architecture, database, API design
   - Various depth levels

9. **gpt5_write** - Content generation
   - Business, technical, creative writing
   - Customizable length and style

10. **gpt5_brainstorm** - Idea generation
    - Multiple perspectives
    - Configurable number of ideas

11. **gpt5_translate** - Language translation
    - Context-aware translation
    - Style preservation

12. **gpt5_summarize** - Text summarization
    - Multiple summary styles
    - Configurable length

### Session Management

13. **gpt5_conversation** - Stateful conversations
    - Maintains context across messages
    - Session-based interactions

14. **gpt5_list_sessions** - View active sessions
    - See all conversation sessions
    - Check session status

15. **gpt5_clear_sessions** - Clear sessions
    - Reset conversation context
    - Clean up old sessions

### Utility Tools

16. **gpt5_explain_routing** - Understand model selection
    - See why a model was chosen
    - Debug routing logic

17. **gpt5_model_info** - Get model capabilities
    - View model specifications
    - Understand limitations

## Example Commands in Claude Code

### Smart Auto-Routing
```
"Ask GPT-5 to analyze this complex algorithm"
→ Automatically routes to GPT-5 reasoning model
```

### Quick Chat
```
"Get a quick explanation of this React hook"
→ Routes to GPT-5-Chat for fast response
```

### Code Analysis
```
"Have GPT-5 review and optimize this database query"
→ Uses gpt5_code tool with optimization task
```

### Creative Writing
```
"Ask GPT-5 to write a creative story about AI"
→ Uses gpt5_chat_creative with high temperature
```

### System Design
```
"Get GPT-5's architecture recommendations for a microservices system"
→ Uses gpt5_design tool for architecture
```

## Model Selection Guidelines

The server intelligently routes based on:

### Routes to GPT-5 (Reasoning):
- Complex mathematical problems
- Multi-step logical reasoning
- Code architecture decisions
- Performance optimization
- Security analysis
- Algorithm design

### Routes to GPT-5-Chat:
- General conversations
- Quick explanations
- Creative content
- Documentation writing
- Simple questions
- Rapid iterations

## Important Notes

### Token Limits (Fixed in v2.0)
- **GPT-5-Chat**: Max 16,384 output tokens
- **GPT-5**: Max 128,000 output tokens
- The server automatically enforces these limits

### Best Practices
1. **Let auto-routing work**: The smart routing usually selects the right model
2. **Be specific**: Include relevant context for better responses
3. **Use sessions**: For multi-turn conversations, sessions maintain context
4. **Clear when done**: Clear sessions to free up resources

### Session Management
- Sessions timeout after 60 minutes
- Maximum 40 messages per session
- Each session is isolated
- Use session IDs to continue conversations

## Integration with Claude Code

I (Claude) can seamlessly work with GPT-5 to:
1. Get second opinions on complex problems
2. Leverage GPT-5's reasoning for algorithmic challenges
3. Combine our strengths for comprehensive solutions
4. Cross-validate important decisions

## Troubleshooting

### If GPT-5 tools are not responding:
1. Check server status with MCP tools
2. Verify environment variables are set
3. Ensure Azure OpenAI credentials are valid
4. Check token limits aren't exceeded

### Common Issues:
- **"max_tokens too large"**: Fixed in v2.0, but ensure maxTokens parameter is reasonable
- **Slow responses**: GPT-5 reasoning takes longer than chat
- **Session errors**: Clear old sessions if hitting limits

## Privacy & Security

- All requests go through Azure OpenAI
- No data stored beyond session timeout
- API keys secured in environment variables
- Conversations not used for training

---

## Quick Reference

| Task | Tool to Use | Example |
|------|------------|---------|
| Complex Analysis | gpt5_reasoning | "Analyze this algorithm's complexity" |
| Quick Help | gpt5_chat_fast | "Quick explanation of async/await" |
| Creative Content | gpt5_chat_creative | "Write a story about..." |
| Code Review | gpt5_code | "Review this function" |
| System Design | gpt5_design | "Design a scalable API" |
| Step-by-step | gpt5_chain_of_thought | "Solve this step by step" |
| Ideas | gpt5_brainstorm | "Ideas for improving..." |

---

*Server Version: 2.0*
*Token limits fixed*
*Last Updated: January 2025*