#!/usr/bin/env node

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  Tool,
} from "@modelcontextprotocol/sdk/types.js";
import * as fs from "fs/promises";
import * as path from "path";
import { createReadStream, createWriteStream } from "fs";
import { pipeline } from "stream/promises";
import * as zlib from "zlib";

const TOOLS: Tool[] = [
  {
    name: "read_file",
    description: "Read contents of a file",
    inputSchema: {
      type: "object",
      properties: {
        path: { type: "string", description: "File path to read" },
        encoding: {
          type: "string",
          enum: ["utf-8", "base64"],
          default: "utf-8",
          description: "File encoding",
        },
      },
      required: ["path"],
    },
  },
  {
    name: "write_file",
    description: "Write content to a file",
    inputSchema: {
      type: "object",
      properties: {
        path: { type: "string", description: "File path to write" },
        content: { type: "string", description: "Content to write" },
        append: {
          type: "boolean",
          default: false,
          description: "Append to file instead of overwriting",
        },
      },
      required: ["path", "content"],
    },
  },
  {
    name: "list_directory",
    description: "List contents of a directory",
    inputSchema: {
      type: "object",
      properties: {
        path: { type: "string", description: "Directory path" },
        recursive: {
          type: "boolean",
          default: false,
          description: "List recursively",
        },
      },
      required: ["path"],
    },
  },
  {
    name: "create_directory",
    description: "Create a new directory",
    inputSchema: {
      type: "object",
      properties: {
        path: { type: "string", description: "Directory path to create" },
        recursive: {
          type: "boolean",
          default: true,
          description: "Create parent directories if needed",
        },
      },
      required: ["path"],
    },
  },
  {
    name: "delete_file",
    description: "Delete a file or directory",
    inputSchema: {
      type: "object",
      properties: {
        path: { type: "string", description: "Path to delete" },
        recursive: {
          type: "boolean",
          default: false,
          description: "Delete directory recursively",
        },
      },
      required: ["path"],
    },
  },
  {
    name: "file_info",
    description: "Get file/directory information",
    inputSchema: {
      type: "object",
      properties: {
        path: { type: "string", description: "Path to inspect" },
      },
      required: ["path"],
    },
  },
  {
    name: "search_files",
    description: "Search for files by name pattern",
    inputSchema: {
      type: "object",
      properties: {
        directory: { type: "string", description: "Directory to search in" },
        pattern: { type: "string", description: "File name pattern (supports wildcards)" },
        maxResults: {
          type: "number",
          default: 50,
          description: "Maximum number of results",
        },
      },
      required: ["directory", "pattern"],
    },
  },
  {
    name: "compress_file",
    description: "Compress a file using gzip",
    inputSchema: {
      type: "object",
      properties: {
        inputPath: { type: "string", description: "File to compress" },
        outputPath: {
          type: "string",
          description: "Output path (optional, defaults to input.gz)",
        },
      },
      required: ["inputPath"],
    },
  },
];

const server = new Server(
  {
    name: "filesystem-mcp-server",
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

async function searchFilesRecursive(
  dir: string,
  pattern: RegExp,
  results: string[],
  maxResults: number
): Promise<void> {
  if (results.length >= maxResults) return;

  const entries = await fs.readdir(dir, { withFileTypes: true });

  for (const entry of entries) {
    if (results.length >= maxResults) break;

    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      try {
        await searchFilesRecursive(fullPath, pattern, results, maxResults);
      } catch (err) {
        // Skip directories we can't access
      }
    } else if (pattern.test(entry.name)) {
      results.push(fullPath);
    }
  }
}

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case "read_file": {
        const { path: filePath, encoding } = args as any;
        const content = await fs.readFile(
          filePath,
          encoding === "base64" ? null : "utf-8"
        );
        const result =
          encoding === "base64"
            ? (content as Buffer).toString("base64")
            : content;

        return {
          content: [{
            type: "text",
            text: `📄 File: ${filePath}\n\n${result}`,
          }],
        };
      }

      case "write_file": {
        const { path: filePath, content, append } = args as any;

        if (append) {
          await fs.appendFile(filePath, content, "utf-8");
        } else {
          await fs.writeFile(filePath, content, "utf-8");
        }

        return {
          content: [{
            type: "text",
            text: `✅ File ${append ? "appended" : "written"}: ${filePath}`,
          }],
        };
      }

      case "list_directory": {
        const { path: dirPath, recursive } = args as any;

        if (recursive) {
          const results: string[] = [];
          await searchFilesRecursive(dirPath, /.*/, results, 1000);
          return {
            content: [{
              type: "text",
              text: `📁 Contents of ${dirPath} (recursive):\n\n${results.join("\n")}`,
            }],
          };
        } else {
          const entries = await fs.readdir(dirPath, { withFileTypes: true });
          const formatted = entries.map(
            (e) => `${e.isDirectory() ? "📁" : "📄"} ${e.name}`
          );

          return {
            content: [{
              type: "text",
              text: `📁 Contents of ${dirPath}:\n\n${formatted.join("\n")}`,
            }],
          };
        }
      }

      case "create_directory": {
        const { path: dirPath, recursive } = args as any;
        await fs.mkdir(dirPath, { recursive });

        return {
          content: [{
            type: "text",
            text: `✅ Directory created: ${dirPath}`,
          }],
        };
      }

      case "delete_file": {
        const { path: filePath, recursive } = args as any;
        const stats = await fs.stat(filePath);

        if (stats.isDirectory()) {
          await fs.rm(filePath, { recursive, force: true });
        } else {
          await fs.unlink(filePath);
        }

        return {
          content: [{
            type: "text",
            text: `🗑️ Deleted: ${filePath}`,
          }],
        };
      }

      case "file_info": {
        const { path: filePath } = args as any;
        const stats = await fs.stat(filePath);

        const info = `📊 File Information: ${filePath}

Type: ${stats.isDirectory() ? "Directory" : "File"}
Size: ${(stats.size / 1024).toFixed(2)} KB
Created: ${stats.birthtime.toLocaleString()}
Modified: ${stats.mtime.toLocaleString()}
Accessed: ${stats.atime.toLocaleString()}
Permissions: ${stats.mode.toString(8).slice(-3)}`;

        return {
          content: [{ type: "text", text: info }],
        };
      }

      case "search_files": {
        const { directory, pattern, maxResults } = args as any;
        const max = maxResults || 50;

        // Convert wildcard pattern to regex
        const regexPattern = pattern
          .replace(/\./g, "\\.")
          .replace(/\*/g, ".*")
          .replace(/\?/g, ".");
        const regex = new RegExp(regexPattern, "i");

        const results: string[] = [];
        await searchFilesRecursive(directory, regex, results, max);

        if (results.length === 0) {
          return {
            content: [{
              type: "text",
              text: `🔍 No files found matching "${pattern}" in ${directory}`,
            }],
          };
        }

        return {
          content: [{
            type: "text",
            text: `🔍 Found ${results.length} file(s) matching "${pattern}":\n\n${results.join("\n")}`,
          }],
        };
      }

      case "compress_file": {
        const { inputPath, outputPath } = args as any;
        const output = outputPath || `${inputPath}.gz`;

        const source = createReadStream(inputPath);
        const destination = createWriteStream(output);
        const gzip = zlib.createGzip();

        await pipeline(source, gzip, destination);

        const originalSize = (await fs.stat(inputPath)).size;
        const compressedSize = (await fs.stat(output)).size;
        const ratio = ((1 - compressedSize / originalSize) * 100).toFixed(2);

        return {
          content: [{
            type: "text",
            text: `✅ File compressed: ${output}\nOriginal: ${(originalSize / 1024).toFixed(2)} KB\nCompressed: ${(compressedSize / 1024).toFixed(2)} KB\nCompression: ${ratio}%`,
          }],
        };
      }

      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  } catch (error: any) {
    return {
      content: [{
        type: "text",
        text: `Error: ${error.message}`,
      }],
      isError: true,
    };
  }
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("File System MCP Server running on stdio");
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
