#!/usr/bin/env node

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  Tool,
} from "@modelcontextprotocol/sdk/types.js";

const TOOLS: Tool[] = [
  {
    name: "calculate",
    description: "Perform basic arithmetic operations",
    inputSchema: {
      type: "object",
      properties: {
        operation: {
          type: "string",
          enum: ["add", "subtract", "multiply", "divide", "modulo", "power"],
          description: "The arithmetic operation to perform",
        },
        a: { type: "number", description: "First number" },
        b: { type: "number", description: "Second number" },
      },
      required: ["operation", "a", "b"],
    },
  },
  {
    name: "scientific_calc",
    description: "Perform scientific calculations (sqrt, sin, cos, tan, log, etc.)",
    inputSchema: {
      type: "object",
      properties: {
        function: {
          type: "string",
          enum: ["sqrt", "cbrt", "sin", "cos", "tan", "asin", "acos", "atan", "log", "log10", "exp", "abs", "ceil", "floor", "round"],
          description: "The mathematical function to apply",
        },
        value: { type: "number", description: "Input value" },
      },
      required: ["function", "value"],
    },
  },
  {
    name: "statistics",
    description: "Calculate statistics for a list of numbers",
    inputSchema: {
      type: "object",
      properties: {
        numbers: {
          type: "array",
          items: { type: "number" },
          description: "Array of numbers",
        },
        operation: {
          type: "string",
          enum: ["mean", "median", "mode", "sum", "min", "max", "range", "variance", "stddev"],
          description: "Statistical operation to perform",
        },
      },
      required: ["numbers", "operation"],
    },
  },
  {
    name: "convert_units",
    description: "Convert between different units",
    inputSchema: {
      type: "object",
      properties: {
        value: { type: "number", description: "Value to convert" },
        from: {
          type: "string",
          enum: ["celsius", "fahrenheit", "kelvin", "meters", "feet", "miles", "kilometers", "pounds", "kilograms", "ounces", "grams"],
          description: "Source unit",
        },
        to: {
          type: "string",
          enum: ["celsius", "fahrenheit", "kelvin", "meters", "feet", "miles", "kilometers", "pounds", "kilograms", "ounces", "grams"],
          description: "Target unit",
        },
      },
      required: ["value", "from", "to"],
    },
  },
  {
    name: "percentage",
    description: "Calculate percentages",
    inputSchema: {
      type: "object",
      properties: {
        operation: {
          type: "string",
          enum: ["of", "increase", "decrease", "difference"],
          description: "Type of percentage calculation",
        },
        value1: { type: "number", description: "First value" },
        value2: { type: "number", description: "Second value (percentage or comparison value)" },
      },
      required: ["operation", "value1", "value2"],
    },
  },
];

const server = new Server(
  {
    name: "calculator-mcp-server",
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

  try {
    switch (name) {
      case "calculate": {
        const { operation, a, b } = args as any;
        let result: number;
        
        switch (operation) {
          case "add": result = a + b; break;
          case "subtract": result = a - b; break;
          case "multiply": result = a * b; break;
          case "divide":
            if (b === 0) throw new Error("Cannot divide by zero");
            result = a / b;
            break;
          case "modulo": result = a % b; break;
          case "power": result = Math.pow(a, b); break;
          default: throw new Error(`Unknown operation: ${operation}`);
        }
        
        return {
          content: [{
            type: "text",
            text: `${a} ${operation} ${b} = ${result}`,
          }],
        };
      }

      case "scientific_calc": {
        const { function: func, value } = args as any;
        let result: number;
        
        switch (func) {
          case "sqrt": result = Math.sqrt(value); break;
          case "cbrt": result = Math.cbrt(value); break;
          case "sin": result = Math.sin(value); break;
          case "cos": result = Math.cos(value); break;
          case "tan": result = Math.tan(value); break;
          case "asin": result = Math.asin(value); break;
          case "acos": result = Math.acos(value); break;
          case "atan": result = Math.atan(value); break;
          case "log": result = Math.log(value); break;
          case "log10": result = Math.log10(value); break;
          case "exp": result = Math.exp(value); break;
          case "abs": result = Math.abs(value); break;
          case "ceil": result = Math.ceil(value); break;
          case "floor": result = Math.floor(value); break;
          case "round": result = Math.round(value); break;
          default: throw new Error(`Unknown function: ${func}`);
        }
        
        return {
          content: [{
            type: "text",
            text: `${func}(${value}) = ${result}`,
          }],
        };
      }

      case "statistics": {
        const { numbers, operation } = args as any;
        
        if (!numbers || numbers.length === 0) {
          throw new Error("Numbers array cannot be empty");
        }
        
        let result: number;
        
        switch (operation) {
          case "sum":
            result = numbers.reduce((a: number, b: number) => a + b, 0);
            break;
          case "mean":
            result = numbers.reduce((a: number, b: number) => a + b, 0) / numbers.length;
            break;
          case "median": {
            const sorted = [...numbers].sort((a, b) => a - b);
            const mid = Math.floor(sorted.length / 2);
            result = sorted.length % 2 === 0 
              ? (sorted[mid - 1] + sorted[mid]) / 2 
              : sorted[mid];
            break;
          }
          case "mode": {
            const freq: { [key: number]: number } = {};
            numbers.forEach((n: number) => freq[n] = (freq[n] || 0) + 1);
            const maxFreq = Math.max(...Object.values(freq));
            result = Number(Object.keys(freq).find(k => freq[Number(k)] === maxFreq));
            break;
          }
          case "min":
            result = Math.min(...numbers);
            break;
          case "max":
            result = Math.max(...numbers);
            break;
          case "range":
            result = Math.max(...numbers) - Math.min(...numbers);
            break;
          case "variance": {
            const mean = numbers.reduce((a: number, b: number) => a + b, 0) / numbers.length;
            result = numbers.reduce((sum: number, n: number) => sum + Math.pow(n - mean, 2), 0) / numbers.length;
            break;
          }
          case "stddev": {
            const mean = numbers.reduce((a: number, b: number) => a + b, 0) / numbers.length;
            const variance = numbers.reduce((sum: number, n: number) => sum + Math.pow(n - mean, 2), 0) / numbers.length;
            result = Math.sqrt(variance);
            break;
          }
          default:
            throw new Error(`Unknown operation: ${operation}`);
        }
        
        return {
          content: [{
            type: "text",
            text: `${operation}([${numbers.join(", ")}]) = ${result}`,
          }],
        };
      }

      case "convert_units": {
        const { value, from, to } = args as any;
        let result: number = value;
        
        // Temperature conversions
        if (["celsius", "fahrenheit", "kelvin"].includes(from)) {
          // Convert to Celsius first
          if (from === "fahrenheit") result = (value - 32) * 5/9;
          else if (from === "kelvin") result = value - 273.15;
          
          // Convert from Celsius to target
          if (to === "fahrenheit") result = result * 9/5 + 32;
          else if (to === "kelvin") result = result + 273.15;
        }
        
        // Length conversions
        else if (["meters", "feet", "miles", "kilometers"].includes(from)) {
          // Convert to meters first
          if (from === "feet") result = value * 0.3048;
          else if (from === "miles") result = value * 1609.34;
          else if (from === "kilometers") result = value * 1000;
          
          // Convert from meters to target
          if (to === "feet") result = result / 0.3048;
          else if (to === "miles") result = result / 1609.34;
          else if (to === "kilometers") result = result / 1000;
        }
        
        // Weight conversions
        else if (["pounds", "kilograms", "ounces", "grams"].includes(from)) {
          // Convert to kilograms first
          if (from === "pounds") result = value * 0.453592;
          else if (from === "ounces") result = value * 0.0283495;
          else if (from === "grams") result = value / 1000;
          
          // Convert from kilograms to target
          if (to === "pounds") result = result / 0.453592;
          else if (to === "ounces") result = result / 0.0283495;
          else if (to === "grams") result = result * 1000;
        }
        
        return {
          content: [{
            type: "text",
            text: `${value} ${from} = ${result.toFixed(4)} ${to}`,
          }],
        };
      }

      case "percentage": {
        const { operation, value1, value2 } = args as any;
        let result: number;
        
        switch (operation) {
          case "of":
            result = (value2 / 100) * value1;
            return {
              content: [{
                type: "text",
                text: `${value2}% of ${value1} = ${result}`,
              }],
            };
          case "increase":
            result = value1 + (value1 * value2 / 100);
            return {
              content: [{
                type: "text",
                text: `${value1} increased by ${value2}% = ${result}`,
              }],
            };
          case "decrease":
            result = value1 - (value1 * value2 / 100);
            return {
              content: [{
                type: "text",
                text: `${value1} decreased by ${value2}% = ${result}`,
              }],
            };
          case "difference":
            result = ((value2 - value1) / value1) * 100;
            return {
              content: [{
                type: "text",
                text: `Percentage difference from ${value1} to ${value2} = ${result.toFixed(2)}%`,
              }],
            };
          default:
            throw new Error(`Unknown operation: ${operation}`);
        }
      }

      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    return {
      content: [{
        type: "text",
        text: `Error: ${errorMessage}`,
      }],
      isError: true,
    };
  }
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Calculator MCP Server running on stdio");
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
