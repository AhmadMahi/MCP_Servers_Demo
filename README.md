# Simple MCP Server

A simple Model Context Protocol (MCP) server implementation with basic tools for testing.

## Features

This MCP server provides the following tools:

1. **add** - Add two numbers together
2. **multiply** - Multiply two numbers
3. **get_current_time** - Get the current time in ISO format
4. **echo** - Echo back a provided message

## Installation

1. Install dependencies:
```bash
npm install
```

2. Build the TypeScript code:
```bash
npm run build
```

## Testing with Claude Desktop

### Step 1: Configure Claude Desktop

1. Locate your Claude Desktop configuration file:
   - **macOS**: `~/Library/Application Support/Claude/claude_desktop_config.json`
   - **Windows**: `%APPDATA%\Claude\claude_desktop_config.json`
   - **Linux**: `~/.config/Claude/claude_desktop_config.json`

2. Add this MCP server to your configuration:

```json
{
  "mcpServers": {
    "simple-mcp-server": {
      "command": "node",
      "args": [
        "/Users/shukranaahmed/Downloads/MCP Server/dist/index.js"
      ]
    }
  }
}
```

**Important**: Replace the path with the absolute path to your `dist/index.js` file.

### Step 2: Restart Claude Desktop

Close and restart Claude Desktop completely for the changes to take effect.

### Step 3: Test the Server

In Claude Desktop, try these prompts:

1. "Add 5 and 3 using the available tools"
2. "What's the current time?"
3. "Echo the message 'Hello MCP!'"
4. "Multiply 7 by 6"

If the server is connected, you'll see a small hammer icon (🔨) in Claude Desktop, and Claude will be able to use your tools.

## Testing with OpenAI (via MCP Inspector)

Since OpenAI doesn't natively support MCP, you can test using the MCP Inspector tool:

### Step 1: Install MCP Inspector

```bash
npx @modelcontextprotocol/inspector node dist/index.js
```

This will:
1. Start your MCP server
2. Launch a web interface at `http://localhost:5173`
3. Allow you to interact with your server's tools

### Step 2: Use the Inspector

1. Open the web interface
2. Select tools from the left panel
3. Fill in parameters
4. Execute and see results

## Development

- **Build**: `npm run build`
- **Watch mode**: `npm run watch`
- **Start server**: `npm start`

## Troubleshooting

### Server not showing in Claude Desktop

1. Check that the path in `claude_desktop_config.json` is correct and absolute
2. Make sure you've built the project (`npm run build`)
3. Restart Claude Desktop completely
4. Check Claude Desktop logs:
   - **macOS**: `~/Library/Logs/Claude/`
   - Look for error messages related to your server

### Tools not working

1. Verify the server is running by checking Claude Desktop's MCP indicator
2. Make sure you're asking Claude to use the tools explicitly
3. Check the server logs for any errors

## Project Structure

```
simple-mcp-server/
├── src/
│   └── index.ts          # Main server implementation
├── dist/                 # Compiled JavaScript (generated)
├── package.json          # Dependencies and scripts
├── tsconfig.json         # TypeScript configuration
└── README.md            # This file
```

## How It Works

1. The server uses the official MCP SDK (`@modelcontextprotocol/sdk`)
2. It communicates via stdio (standard input/output)
3. Claude Desktop starts the server as a child process
4. When you chat with Claude, it can call your server's tools
5. Results are returned and incorporated into Claude's responses

## Extending the Server

To add new tools:

1. Add a new tool definition to the `TOOLS` array
2. Add a new case in the `CallToolRequestSchema` handler
3. Rebuild the project
4. Restart Claude Desktop

Example:

```typescript
// Add to TOOLS array
{
  name: "reverse_string",
  description: "Reverse a string",
  inputSchema: {
    type: "object",
    properties: {
      text: {
        type: "string",
        description: "The string to reverse",
      },
    },
    required: ["text"],
  },
}

// Add to switch statement
case "reverse_string": {
  const text = args?.text as string;
  const reversed = text.split("").reverse().join("");
  return {
    content: [
      {
        type: "text",
        text: `Reversed: ${reversed}`,
      },
    ],
  };
}
```

## Resources

- [MCP Documentation](https://modelcontextprotocol.io/)
- [MCP SDK](https://github.com/modelcontextprotocol/typescript-sdk)
- [Claude Desktop](https://claude.ai/download)

## License

MIT
