# Setup Example for Claude Code

This document shows how to configure the Universal AI MCP Server with Claude Code.

## 1. Install the Server

```bash
# Clone the repository
git clone https://github.com/Daniel-DDV/universal-ai-mcp-server.git
cd universal-ai-mcp-server

# Install dependencies
npm install

# Build the project
npm run build
```

## 2. Configure Environment

```bash
# Copy the example environment file
cp .env.example .env

# Edit .env with your API credentials
# For Azure: Set API_PROVIDER=azure and add Azure credentials
# For OpenAI: Set API_PROVIDER=openai and add OpenAI API key
```

## 3. Add to Claude Code

Add this configuration to your Claude Code settings:

**Windows** (`%APPDATA%\Claude\claude_desktop_config.json`):
```json
{
  "mcpServers": {
    "universal-ai-server": {
      "command": "node",
      "args": ["C:\\path\\to\\universal-ai-mcp-server\\dist\\index.js"]
    }
  }
}
```

**macOS/Linux** (`~/.config/Claude/claude_desktop_config.json`):
```json
{
  "mcpServers": {
    "universal-ai-server": {
      "command": "node",
      "args": ["/path/to/universal-ai-mcp-server/dist/index.js"]
    }
  }
}
```

## 4. Restart Claude Code

After adding the configuration, completely restart Claude Code for the changes to take effect.

## 5. Verify Connection

In Claude Code, you should see the Universal AI tools available. You can verify by asking Claude to list available MCP tools.

## Troubleshooting

- **Server not connecting**: Check that the path in claude_desktop_config.json is correct
- **API errors**: Verify your API credentials in .env
- **Build errors**: Ensure Node.js 18+ is installed