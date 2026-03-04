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
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const NOTES_DIR = path.join(__dirname, "..", "data", "notes");

// Ensure notes directory exists
await fs.mkdir(NOTES_DIR, { recursive: true });

const TOOLS: Tool[] = [
  {
    name: "create_note",
    description: "Create a new note with title and content",
    inputSchema: {
      type: "object",
      properties: {
        title: {
          type: "string",
          description: "Note title (will be used as filename)",
        },
        content: {
          type: "string",
          description: "Note content",
        },
        tags: {
          type: "array",
          items: { type: "string" },
          description: "Optional tags for the note",
        },
      },
      required: ["title", "content"],
    },
  },
  {
    name: "read_note",
    description: "Read a note by its title",
    inputSchema: {
      type: "object",
      properties: {
        title: {
          type: "string",
          description: "Note title",
        },
      },
      required: ["title"],
    },
  },
  {
    name: "list_notes",
    description: "List all available notes",
    inputSchema: {
      type: "object",
      properties: {},
    },
  },
  {
    name: "update_note",
    description: "Update an existing note",
    inputSchema: {
      type: "object",
      properties: {
        title: {
          type: "string",
          description: "Note title",
        },
        content: {
          type: "string",
          description: "New content",
        },
      },
      required: ["title", "content"],
    },
  },
  {
    name: "delete_note",
    description: "Delete a note",
    inputSchema: {
      type: "object",
      properties: {
        title: {
          type: "string",
          description: "Note title to delete",
        },
      },
      required: ["title"],
    },
  },
  {
    name: "search_notes",
    description: "Search notes by keyword",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Search query",
        },
      },
      required: ["query"],
    },
  },
];

const server = new Server(
  {
    name: "notes-mcp-server",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

function sanitizeFilename(title: string): string {
  return title.replace(/[^a-z0-9_-]/gi, "_").toLowerCase() + ".json";
}

server.setRequestHandler(ListToolsRequestSchema, async () => {
  return { tools: TOOLS };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case "create_note": {
        const { title, content, tags } = args as any;
        const filename = sanitizeFilename(title);
        const filepath = path.join(NOTES_DIR, filename);
        
        // Check if note already exists
        try {
          await fs.access(filepath);
          throw new Error(`Note "${title}" already exists. Use update_note to modify it.`);
        } catch (err: any) {
          if (err.code !== "ENOENT") throw err;
        }
        
        const note = {
          title,
          content,
          tags: tags || [],
          created: new Date().toISOString(),
          modified: new Date().toISOString(),
        };
        
        await fs.writeFile(filepath, JSON.stringify(note, null, 2));
        
        return {
          content: [{
            type: "text",
            text: `✅ Note "${title}" created successfully!`,
          }],
        };
      }

      case "read_note": {
        const { title } = args as any;
        const filename = sanitizeFilename(title);
        const filepath = path.join(NOTES_DIR, filename);
        
        const data = await fs.readFile(filepath, "utf-8");
        const note = JSON.parse(data);
        
        let result = `📝 **${note.title}**\n\n`;
        result += `${note.content}\n\n`;
        if (note.tags && note.tags.length > 0) {
          result += `🏷️ Tags: ${note.tags.join(", ")}\n`;
        }
        result += `📅 Created: ${new Date(note.created).toLocaleString()}\n`;
        result += `🔄 Modified: ${new Date(note.modified).toLocaleString()}`;
        
        return {
          content: [{ type: "text", text: result }],
        };
      }

      case "list_notes": {
        const files = await fs.readdir(NOTES_DIR);
        const jsonFiles = files.filter(f => f.endsWith(".json"));
        
        if (jsonFiles.length === 0) {
          return {
            content: [{
              type: "text",
              text: "📭 No notes found. Create your first note!",
            }],
          };
        }
        
        const notes = [];
        for (const file of jsonFiles) {
          const data = await fs.readFile(path.join(NOTES_DIR, file), "utf-8");
          const note = JSON.parse(data);
          notes.push(note);
        }
        
        // Sort by modified date
        notes.sort((a, b) => new Date(b.modified).getTime() - new Date(a.modified).getTime());
        
        let result = `📚 **All Notes (${notes.length})**\n\n`;
        notes.forEach((note, idx) => {
          result += `${idx + 1}. **${note.title}**\n`;
          result += `   ${note.content.substring(0, 60)}${note.content.length > 60 ? "..." : ""}\n`;
          if (note.tags && note.tags.length > 0) {
            result += `   🏷️ ${note.tags.join(", ")}\n`;
          }
          result += `   🔄 ${new Date(note.modified).toLocaleDateString()}\n\n`;
        });
        
        return {
          content: [{ type: "text", text: result }],
        };
      }

      case "update_note": {
        const { title, content } = args as any;
        const filename = sanitizeFilename(title);
        const filepath = path.join(NOTES_DIR, filename);
        
        const data = await fs.readFile(filepath, "utf-8");
        const note = JSON.parse(data);
        
        note.content = content;
        note.modified = new Date().toISOString();
        
        await fs.writeFile(filepath, JSON.stringify(note, null, 2));
        
        return {
          content: [{
            type: "text",
            text: `✅ Note "${title}" updated successfully!`,
          }],
        };
      }

      case "delete_note": {
        const { title } = args as any;
        const filename = sanitizeFilename(title);
        const filepath = path.join(NOTES_DIR, filename);
        
        await fs.unlink(filepath);
        
        return {
          content: [{
            type: "text",
            text: `🗑️ Note "${title}" deleted successfully!`,
          }],
        };
      }

      case "search_notes": {
        const { query } = args as any;
        const files = await fs.readdir(NOTES_DIR);
        const jsonFiles = files.filter(f => f.endsWith(".json"));
        
        const matches = [];
        for (const file of jsonFiles) {
          const data = await fs.readFile(path.join(NOTES_DIR, file), "utf-8");
          const note = JSON.parse(data);
          
          const searchText = `${note.title} ${note.content} ${note.tags?.join(" ")}`.toLowerCase();
          if (searchText.includes(query.toLowerCase())) {
            matches.push(note);
          }
        }
        
        if (matches.length === 0) {
          return {
            content: [{
              type: "text",
              text: `🔍 No notes found matching "${query}"`,
            }],
          };
        }
        
        let result = `🔍 **Search Results for "${query}" (${matches.length})**\n\n`;
        matches.forEach((note, idx) => {
          result += `${idx + 1}. **${note.title}**\n`;
          result += `   ${note.content.substring(0, 100)}${note.content.length > 100 ? "..." : ""}\n\n`;
        });
        
        return {
          content: [{ type: "text", text: result }],
        };
      }

      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  } catch (error: any) {
    const errorMessage = error.message || String(error);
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
  console.error("Notes MCP Server running on stdio");
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
