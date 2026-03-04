#!/usr/bin/env node

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  Tool,
} from "@modelcontextprotocol/sdk/types.js";
import * as crypto from "crypto";

const TOOLS: Tool[] = [
  {
    name: "base64_encode",
    description: "Encode text to Base64",
    inputSchema: {
      type: "object",
      properties: {
        text: { type: "string", description: "Text to encode" },
      },
      required: ["text"],
    },
  },
  {
    name: "base64_decode",
    description: "Decode Base64 to text",
    inputSchema: {
      type: "object",
      properties: {
        encoded: { type: "string", description: "Base64 encoded string" },
      },
      required: ["encoded"],
    },
  },
  {
    name: "url_encode",
    description: "URL encode a string",
    inputSchema: {
      type: "object",
      properties: {
        text: { type: "string", description: "Text to URL encode" },
      },
      required: ["text"],
    },
  },
  {
    name: "url_decode",
    description: "URL decode a string",
    inputSchema: {
      type: "object",
      properties: {
        encoded: { type: "string", description: "URL encoded string" },
      },
      required: ["encoded"],
    },
  },
  {
    name: "hash_text",
    description: "Generate hash of text (md5, sha1, sha256, sha512)",
    inputSchema: {
      type: "object",
      properties: {
        text: { type: "string", description: "Text to hash" },
        algorithm: {
          type: "string",
          enum: ["md5", "sha1", "sha256", "sha512"],
          description: "Hash algorithm",
          default: "sha256",
        },
      },
      required: ["text"],
    },
  },
  {
    name: "uuid_generate",
    description: "Generate a random UUID (v4)",
    inputSchema: {
      type: "object",
      properties: {
        count: {
          type: "number",
          description: "Number of UUIDs to generate",
          default: 1,
        },
      },
    },
  },
  {
    name: "format_json",
    description: "Format/prettify JSON string",
    inputSchema: {
      type: "object",
      properties: {
        json: { type: "string", description: "JSON string to format" },
        indent: {
          type: "number",
          description: "Number of spaces for indentation",
          default: 2,
        },
      },
      required: ["json"],
    },
  },
  {
    name: "minify_json",
    description: "Minify JSON string (remove whitespace)",
    inputSchema: {
      type: "object",
      properties: {
        json: { type: "string", description: "JSON string to minify" },
      },
      required: ["json"],
    },
  },
  {
    name: "generate_password",
    description: "Generate a random password",
    inputSchema: {
      type: "object",
      properties: {
        length: {
          type: "number",
          description: "Password length",
          default: 16,
        },
        include_symbols: {
          type: "boolean",
          description: "Include special characters",
          default: true,
        },
        include_numbers: {
          type: "boolean",
          description: "Include numbers",
          default: true,
        },
      },
    },
  },
  {
    name: "timestamp_convert",
    description: "Convert between Unix timestamp and human-readable date",
    inputSchema: {
      type: "object",
      properties: {
        value: {
          type: "string",
          description: "Unix timestamp or ISO date string",
        },
      },
      required: ["value"],
    },
  },
];

const server = new Server(
  {
    name: "webtools-mcp-server",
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
      case "base64_encode": {
        const { text } = args as any;
        const encoded = Buffer.from(text).toString("base64");
        return {
          content: [{ type: "text", text: `Base64 Encoded:\n${encoded}` }],
        };
      }

      case "base64_decode": {
        const { encoded } = args as any;
        const decoded = Buffer.from(encoded, "base64").toString("utf-8");
        return {
          content: [{ type: "text", text: `Decoded:\n${decoded}` }],
        };
      }

      case "url_encode": {
        const { text } = args as any;
        const encoded = encodeURIComponent(text);
        return {
          content: [{ type: "text", text: `URL Encoded:\n${encoded}` }],
        };
      }

      case "url_decode": {
        const { encoded } = args as any;
        const decoded = decodeURIComponent(encoded);
        return {
          content: [{ type: "text", text: `Decoded:\n${decoded}` }],
        };
      }

      case "hash_text": {
        const { text, algorithm } = args as any;
        const algo = algorithm || "sha256";
        const hash = crypto.createHash(algo).update(text).digest("hex");
        return {
          content: [{
            type: "text",
            text: `${algo.toUpperCase()} Hash:\n${hash}`,
          }],
        };
      }

      case "uuid_generate": {
        const count = (args as any)?.count || 1;
        const uuids = [];
        for (let i = 0; i < count; i++) {
          uuids.push(crypto.randomUUID());
        }
        return {
          content: [{
            type: "text",
            text: `Generated UUID${count > 1 ? "s" : ""}:\n${uuids.join("\n")}`,
          }],
        };
      }

      case "format_json": {
        const { json, indent } = args as any;
        const parsed = JSON.parse(json);
        const formatted = JSON.stringify(parsed, null, indent || 2);
        return {
          content: [{
            type: "text",
            text: `Formatted JSON:\n\`\`\`json\n${formatted}\n\`\`\``,
          }],
        };
      }

      case "minify_json": {
        const { json } = args as any;
        const parsed = JSON.parse(json);
        const minified = JSON.stringify(parsed);
        return {
          content: [{
            type: "text",
            text: `Minified JSON:\n${minified}`,
          }],
        };
      }

      case "generate_password": {
        const { length, include_symbols, include_numbers } = args as any;
        const len = length || 16;
        const symbols = include_symbols !== false;
        const numbers = include_numbers !== false;
        
        let charset = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
        if (numbers) charset += "0123456789";
        if (symbols) charset += "!@#$%^&*()_+-=[]{}|;:,.<>?";
        
        let password = "";
        const randomBytes = crypto.randomBytes(len);
        for (let i = 0; i < len; i++) {
          password += charset[randomBytes[i] % charset.length];
        }
        
        return {
          content: [{
            type: "text",
            text: `Generated Password (${len} characters):\n${password}`,
          }],
        };
      }

      case "timestamp_convert": {
        const { value } = args as any;
        
        // Check if it's a Unix timestamp (number or string of digits)
        if (/^\d+$/.test(value)) {
          const timestamp = parseInt(value);
          const date = new Date(timestamp * (timestamp < 10000000000 ? 1000 : 1));
          return {
            content: [{
              type: "text",
              text: `Unix Timestamp: ${timestamp}\nHuman Readable: ${date.toISOString()}\nLocal: ${date.toLocaleString()}`,
            }],
          };
        } else {
          // Try to parse as date string
          const date = new Date(value);
          if (isNaN(date.getTime())) {
            throw new Error("Invalid date format");
          }
          const timestamp = Math.floor(date.getTime() / 1000);
          return {
            content: [{
              type: "text",
              text: `Date: ${date.toISOString()}\nUnix Timestamp: ${timestamp}\nLocal: ${date.toLocaleString()}`,
            }],
          };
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
  console.error("Web Tools MCP Server running on stdio");
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
