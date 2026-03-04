#!/usr/bin/env node

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  Tool,
} from "@modelcontextprotocol/sdk/types.js";
import fetch from "node-fetch";

// API key from environment variable
const API_KEY = process.env.OPENWEATHER_API_KEY || "";

const TOOLS: Tool[] = [
  {
    name: "get_current_weather",
    description: "Get current weather for a city",
    inputSchema: {
      type: "object",
      properties: {
        city: {
          type: "string",
          description: "City name (e.g., 'London', 'New York')",
        },
        units: {
          type: "string",
          enum: ["metric", "imperial", "standard"],
          description: "Temperature units (metric=Celsius, imperial=Fahrenheit, standard=Kelvin)",
          default: "metric",
        },
      },
      required: ["city"],
    },
  },
  {
    name: "get_forecast",
    description: "Get 5-day weather forecast for a city",
    inputSchema: {
      type: "object",
      properties: {
        city: {
          type: "string",
          description: "City name",
        },
        units: {
          type: "string",
          enum: ["metric", "imperial", "standard"],
          description: "Temperature units",
          default: "metric",
        },
      },
      required: ["city"],
    },
  },
  {
    name: "get_weather_by_coordinates",
    description: "Get current weather by latitude and longitude",
    inputSchema: {
      type: "object",
      properties: {
        lat: {
          type: "number",
          description: "Latitude",
        },
        lon: {
          type: "number",
          description: "Longitude",
        },
        units: {
          type: "string",
          enum: ["metric", "imperial", "standard"],
          description: "Temperature units",
          default: "metric",
        },
      },
      required: ["lat", "lon"],
    },
  },
];

const server = new Server(
  {
    name: "weather-mcp-server",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

server.setRequestHandler(ListToolsRequestSchema, async () => {
  return { tools: TOOLS };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  if (!API_KEY) {
    return {
      content: [
        {
          type: "text",
          text: "Error: OPENWEATHER_API_KEY environment variable not set. Get your key from https://openweathermap.org/api",
        },
      ],
      isError: true,
    };
  }

  try {
    switch (name) {
      case "get_current_weather": {
        const city = args?.city as string;
        const units = (args?.units as string) || "metric";
        
        const response = await fetch(
          `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&units=${units}&appid=${API_KEY}`
        );
        
        if (!response.ok) {
          throw new Error(`API error: ${response.status} ${response.statusText}`);
        }
        
        const data: any = await response.json();
        const tempUnit = units === "metric" ? "°C" : units === "imperial" ? "°F" : "K";
        
        const result = `🌤️ Weather in ${data.name}, ${data.sys.country}
Temperature: ${data.main.temp}${tempUnit} (feels like ${data.main.feels_like}${tempUnit})
Conditions: ${data.weather[0].main} - ${data.weather[0].description}
Humidity: ${data.main.humidity}%
Wind Speed: ${data.wind.speed} ${units === "metric" ? "m/s" : "mph"}
Pressure: ${data.main.pressure} hPa
Visibility: ${data.visibility / 1000} km`;
        
        return {
          content: [{ type: "text", text: result }],
        };
      }

      case "get_forecast": {
        const city = args?.city as string;
        const units = (args?.units as string) || "metric";
        
        const response = await fetch(
          `https://api.openweathermap.org/data/2.5/forecast?q=${encodeURIComponent(city)}&units=${units}&appid=${API_KEY}`
        );
        
        if (!response.ok) {
          throw new Error(`API error: ${response.status} ${response.statusText}`);
        }
        
        const data: any = await response.json();
        const tempUnit = units === "metric" ? "°C" : units === "imperial" ? "°F" : "K";
        
        let result = `📅 5-Day Forecast for ${data.city.name}, ${data.city.country}\n\n`;
        
        // Group by day
        const dailyForecasts: any = {};
        data.list.forEach((item: any) => {
          const date = new Date(item.dt * 1000).toLocaleDateString();
          if (!dailyForecasts[date]) {
            dailyForecasts[date] = [];
          }
          dailyForecasts[date].push(item);
        });
        
        // Show first 5 days
        Object.entries(dailyForecasts).slice(0, 5).forEach(([date, forecasts]: [string, any]) => {
          const temps = forecasts.map((f: any) => f.main.temp);
          const minTemp = Math.min(...temps);
          const maxTemp = Math.max(...temps);
          const condition = forecasts[0].weather[0].main;
          
          result += `${date}: ${minTemp.toFixed(1)}${tempUnit} - ${maxTemp.toFixed(1)}${tempUnit}, ${condition}\n`;
        });
        
        return {
          content: [{ type: "text", text: result }],
        };
      }

      case "get_weather_by_coordinates": {
        const lat = args?.lat as number;
        const lon = args?.lon as number;
        const units = (args?.units as string) || "metric";
        
        const response = await fetch(
          `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&units=${units}&appid=${API_KEY}`
        );
        
        if (!response.ok) {
          throw new Error(`API error: ${response.status} ${response.statusText}`);
        }
        
        const data: any = await response.json();
        const tempUnit = units === "metric" ? "°C" : units === "imperial" ? "°F" : "K";
        
        const result = `🌍 Weather at coordinates (${lat}, ${lon})
Location: ${data.name}, ${data.sys.country}
Temperature: ${data.main.temp}${tempUnit}
Conditions: ${data.weather[0].main} - ${data.weather[0].description}
Humidity: ${data.main.humidity}%
Wind Speed: ${data.wind.speed} ${units === "metric" ? "m/s" : "mph"}`;
        
        return {
          content: [{ type: "text", text: result }],
        };
      }

      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    return {
      content: [
        {
          type: "text",
          text: `Error: ${errorMessage}`,
        },
      ],
      isError: true,
    };
  }
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Weather MCP Server running on stdio");
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
