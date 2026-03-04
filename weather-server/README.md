# Weather MCP Server

OpenWeatherMap API integration for Claude Desktop.

## Setup

1. Get a free API key from [OpenWeatherMap](https://openweathermap.org/api)

2. Create a `.env` file:
```bash
cp .env.example .env
```

3. Edit `.env` and add your API key:
```
OPENWEATHER_API_KEY=your_actual_api_key_here
```

4. Install and build:
```bash
npm install
npm run build
```

## Available Tools

- **get_current_weather** - Get current weather for any city
- **get_forecast** - Get 5-day weather forecast
- **get_weather_by_coordinates** - Get weather by lat/lon coordinates

## Configuration

Add to your `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "weather-server": {
      "command": "node",
      "args": [
        "/Users/shukranaahmed/Downloads/MCP Server/weather-server/dist/index.js"
      ],
      "env": {
        "OPENWEATHER_API_KEY": "your_api_key_here"
      }
    }
  }
}
```

## Example Usage

Ask Claude:
- "What's the weather in London?"
- "Show me the 5-day forecast for Tokyo in Fahrenheit"
- "Get weather for latitude 40.7128, longitude -74.0060"
