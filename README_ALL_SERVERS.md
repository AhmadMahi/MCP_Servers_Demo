# MCP Servers Collection

A collection of useful Model Context Protocol (MCP) servers for Claude Desktop and other MCP-compatible clients.

## 📦 Servers Included

### 1. **Simple MCP Server** (`simple-mcp-server`)
Basic demonstration server with simple tools
- Add two numbers
- Multiply numbers
- Get current time
- Echo messages

### 2. **Weather Server** (`weather-server`)
OpenWeatherMap API integration
- Current weather by city
- 5-day weather forecast
- Weather by coordinates
- Multiple unit systems (metric/imperial)

**Requires:** OpenWeatherMap API key (free at openweathermap.org)

### 3. **Calculator Server** (`calculator-server`)
Advanced mathematical operations
- Basic arithmetic (add, subtract, multiply, divide, power, modulo)
- Scientific functions (sqrt, sin, cos, tan, log, exp, etc.)
- Statistics (mean, median, mode, stddev, variance)
- Unit conversions (temperature, length, weight)
- Percentage calculations

### 4. **Notes Server** (`notes-server`)
Simple persistent note-taking system
- Create, read, update, delete notes
- List all notes
- Search notes by keyword
- Tag system
- File-based storage

### 5. **Web Tools Server** (`webtools-server`)
Web development utilities
- Base64 encode/decode
- URL encode/decode
- Hash generation (MD5, SHA1, SHA256, SHA512)
- UUID generation
- JSON formatting/minification
- Password generation
- Unix timestamp conversion

## 🚀 Quick Start

### Install All Servers

```bash
cd "/Users/shukranaahmed/Downloads/MCP Server"

# Build all servers
for dir in weather-server calculator-server notes-server webtools-server; do
  cd $dir
  npm install
  npm run build
  cd ..
done
```

### Configure Claude Desktop

Edit or create: `~/Library/Application Support/Claude/claude_desktop_config.json`

```json
{
  "mcpServers": {
    "simple-mcp-server": {
      "command": "node",
      "args": ["/Users/shukranaahmed/Downloads/MCP Server/dist/index.js"]
    },
    "weather-server": {
      "command": "node",
      "args": ["/Users/shukranaahmed/Downloads/MCP Server/weather-server/dist/index.js"],
      "env": {
        "OPENWEATHER_API_KEY": "your_api_key_here"
      }
    },
    "calculator-server": {
      "command": "node",
      "args": ["/Users/shukranaahmed/Downloads/MCP Server/calculator-server/dist/index.js"]
    },
    "notes-server": {
      "command": "node",
      "args": ["/Users/shukranaahmed/Downloads/MCP Server/notes-server/dist/index.js"]
    },
    "webtools-server": {
      "command": "node",
      "args": ["/Users/shukranaahmed/Downloads/MCP Server/webtools-server/dist/index.js"]
    }
  }
}
```

**Note:** Remove the weather-server entry if you don't have an API key yet.

### Restart Claude Desktop

Completely quit and restart Claude Desktop for changes to take effect.

## 📝 Example Prompts

### Calculator
- "Calculate the square root of 144"
- "What's 25% of 200?"
- "Convert 100 Fahrenheit to Celsius"
- "Find the mean and standard deviation of [10, 20, 30, 40, 50]"

### Weather
- "What's the weather in Paris?"
- "Show me a 5-day forecast for New York in Fahrenheit"
- "Get weather at coordinates 51.5074, -0.1278"

### Notes
- "Create a note titled 'Meeting Notes' with content 'Discuss project timeline'"
- "List all my notes"
- "Search notes for 'project'"
- "Read the note titled 'Meeting Notes'"

### Web Tools
- "Base64 encode 'Hello World'"
- "Generate a SHA256 hash of 'password123'"
- "Generate 3 UUIDs"
- "Create a strong 20-character password"
- "Format this JSON: {\"name\":\"John\",\"age\":30}"

## 🔧 Development

### Build Individual Server
```bash
cd <server-directory>
npm run build
```

### Watch Mode (Auto-rebuild)
```bash
npm run watch
```

### Test Server Directly
```bash
# Using MCP Inspector
npx @modelcontextprotocol/inspector node dist/index.js
```

## 📂 Project Structure

```
MCP Server/
├── src/                      # Simple server source
├── dist/                     # Simple server build output
├── weather-server/
│   ├── src/
│   ├── dist/
│   └── data/                 # (created at runtime)
├── calculator-server/
│   ├── src/
│   └── dist/
├── notes-server/
│   ├── src/
│   ├── dist/
│   └── data/notes/          # Note storage
├── webtools-server/
│   ├── src/
│   └── dist/
└── README.md                 # This file
```

## 🐛 Troubleshooting

### Server not appearing in Claude

1. Check the path in `claude_desktop_config.json` is absolute and correct
2. Verify you've run `npm run build` in each server directory
3. Restart Claude Desktop completely
4. Check logs: `~/Library/Logs/Claude/`

### Weather API not working

1. Ensure API key is set in config
2. Verify key is active at openweathermap.org
3. Check you haven't exceeded rate limits (60 calls/minute free tier)

### Notes not persisting

1. Check write permissions in the notes-server directory
2. Verify `data/notes/` directory exists (created automatically)

## 📚 Resources

- [MCP Documentation](https://modelcontextprotocol.io/)
- [MCP SDK](https://github.com/modelcontextprotocol/typescript-sdk)
- [OpenWeatherMap API](https://openweathermap.org/api)

## 📄 License

MIT
