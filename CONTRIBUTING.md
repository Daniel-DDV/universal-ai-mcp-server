# Contributing to GPT-5 MCP Agent

Thank you for your interest in contributing to the GPT-5 MCP Agent! This document provides guidelines and instructions for contributing to the project.

## Code of Conduct

Please be respectful and professional in all interactions. We aim to maintain a welcoming and inclusive environment for all contributors.

## Getting Started

1. Fork the repository
2. Clone your fork locally
3. Create a new branch for your feature/fix
4. Make your changes
5. Test thoroughly
6. Submit a pull request

## Development Setup

```bash
# Clone the repository
git clone https://github.com/yourusername/gpt5-mcp-agent.git
cd gpt5-mcp-agent

# Install dependencies
npm install

# Copy environment template
cp .env.example .env

# Configure your Azure OpenAI credentials in .env

# Build the project
npm run build

# Run in development mode
npm run dev
```

## Project Structure

```
universal-ai-mcp-server/
├── src/
│   ├── index.ts           # Main server implementation
│   ├── universal-client.ts # Client with multi-provider support
│   ├── model-router.ts    # Intelligent model selection
│   ├── types.ts           # TypeScript definitions
│   └── tools/             # Individual tool implementations
├── dist/                  # Compiled JavaScript output
├── .env.example           # Environment template
└── package.json           # Project configuration
```

## Coding Standards

### TypeScript Guidelines

- Use strict TypeScript mode
- Define proper types for all parameters and return values
- Avoid using `any` type unless absolutely necessary
- Use interfaces for object shapes
- Use enums for fixed sets of values

### Code Style

- Use 2 spaces for indentation
- Use meaningful variable and function names
- Add JSDoc comments for public functions
- Keep functions focused and single-purpose
- Handle errors gracefully with try-catch blocks

### Example:

```typescript
/**
 * Processes a chat request with the specified model
 * @param request - The chat request parameters
 * @param model - The model to use (gpt-5 or gpt-5-chat)
 * @returns Promise<ChatResponse>
 */
async function processChat(
  request: ChatRequest,
  model: ModelType
): Promise<ChatResponse> {
  try {
    // Implementation
  } catch (error) {
    throw new GPT5Error('Failed to process chat', error);
  }
}
```

## Testing

Before submitting a PR:

1. **Build the project**: `npm run build`
2. **Test locally**: Use the test scripts in the project
3. **Verify functionality**: Test all modified tools
4. **Check for TypeScript errors**: Ensure no compilation errors
5. **Test edge cases**: Include error scenarios

## Adding New Tools

When adding a new tool:

1. Define the tool schema using Zod
2. Implement the handler function
3. Add proper error handling
4. Update the README with usage examples
5. Test thoroughly with various inputs

Example structure:

```typescript
server.tool(
  "tool_name",
  "Tool description",
  {
    // Zod schema for parameters
  },
  async (params) => {
    try {
      // Implementation
      return { content: [{ type: "text", text: result }] };
    } catch (error) {
      // Error handling
    }
  }
);
```

## Commit Messages

Use clear, descriptive commit messages:

- `feat:` New feature
- `fix:` Bug fix
- `docs:` Documentation changes
- `refactor:` Code refactoring
- `test:` Test additions or changes
- `chore:` Maintenance tasks

Examples:
- `feat: add support for streaming responses`
- `fix: correct max_tokens limit for gpt-5-chat`
- `docs: update README with new tool examples`

## Pull Request Process

1. **Create a descriptive PR title**
2. **Fill out the PR template** (if available)
3. **Describe your changes** clearly
4. **Reference any related issues**
5. **Ensure all checks pass**
6. **Request review** from maintainers

## Common Issues and Solutions

### Max Tokens Error
- GPT-5-Chat supports max 16384 completion tokens
- GPT-5 supports max 128000 completion tokens
- Always validate token limits before API calls

### Model Selection
- Use smart routing for automatic selection
- Override with `forceModel` when needed
- Consider context window limitations

### Error Handling
- Always wrap API calls in try-catch
- Provide meaningful error messages
- Include context in error logs

## API Compatibility

Currently supports:
- Azure OpenAI API
- Planning: Standard OpenAI API support

## Security Considerations

- Never commit API keys or secrets
- Use environment variables for configuration
- Validate all user inputs
- Sanitize error messages to avoid exposing sensitive data

## Documentation

When adding features:
- Update README.md with examples
- Add JSDoc comments to functions
- Update type definitions
- Include usage examples

## Questions and Support

- Open an issue for bugs or feature requests
- Join discussions in existing issues
- Check existing documentation first

## License

By contributing, you agree that your contributions will be licensed under the MIT License.

Thank you for contributing to GPT-5 MCP Agent!