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
const TASKS_FILE = path.join(__dirname, "..", "data", "tasks.json");

interface Task {
  id: number;
  title: string;
  description?: string;
  completed: boolean;
  priority: "low" | "medium" | "high";
  dueDate?: string;
  tags: string[];
  createdAt: string;
  completedAt?: string;
}

// Ensure data directory and tasks file exist
await fs.mkdir(path.dirname(TASKS_FILE), { recursive: true });
try {
  await fs.access(TASKS_FILE);
} catch {
  await fs.writeFile(TASKS_FILE, JSON.stringify([], null, 2));
}

async function loadTasks(): Promise<Task[]> {
  const data = await fs.readFile(TASKS_FILE, "utf-8");
  return JSON.parse(data);
}

async function saveTasks(tasks: Task[]): Promise<void> {
  await fs.writeFile(TASKS_FILE, JSON.stringify(tasks, null, 2));
}

const TOOLS: Tool[] = [
  {
    name: "create_task",
    description: "Create a new task",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string", description: "Task title" },
        description: { type: "string", description: "Task description" },
        priority: {
          type: "string",
          enum: ["low", "medium", "high"],
          default: "medium",
          description: "Task priority",
        },
        dueDate: {
          type: "string",
          description: "Due date (ISO format or human-readable)",
        },
        tags: {
          type: "array",
          items: { type: "string" },
          description: "Task tags",
        },
      },
      required: ["title"],
    },
  },
  {
    name: "list_tasks",
    description: "List all tasks with optional filters",
    inputSchema: {
      type: "object",
      properties: {
        status: {
          type: "string",
          enum: ["all", "pending", "completed"],
          default: "all",
          description: "Filter by status",
        },
        priority: {
          type: "string",
          enum: ["low", "medium", "high"],
          description: "Filter by priority",
        },
        tag: { type: "string", description: "Filter by tag" },
      },
    },
  },
  {
    name: "get_task",
    description: "Get details of a specific task",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "number", description: "Task ID" },
      },
      required: ["id"],
    },
  },
  {
    name: "update_task",
    description: "Update an existing task",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "number", description: "Task ID" },
        title: { type: "string", description: "New title" },
        description: { type: "string", description: "New description" },
        priority: {
          type: "string",
          enum: ["low", "medium", "high"],
          description: "New priority",
        },
        dueDate: { type: "string", description: "New due date" },
        tags: {
          type: "array",
          items: { type: "string" },
          description: "New tags",
        },
      },
      required: ["id"],
    },
  },
  {
    name: "complete_task",
    description: "Mark a task as completed",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "number", description: "Task ID" },
      },
      required: ["id"],
    },
  },
  {
    name: "delete_task",
    description: "Delete a task",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "number", description: "Task ID" },
      },
      required: ["id"],
    },
  },
  {
    name: "search_tasks",
    description: "Search tasks by keyword",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Search query" },
      },
      required: ["query"],
    },
  },
  {
    name: "get_statistics",
    description: "Get task statistics",
    inputSchema: {
      type: "object",
      properties: {},
    },
  },
];

const server = new Server(
  {
    name: "taskmanager-mcp-server",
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

function formatTask(task: Task): string {
  const priorityEmoji = {
    low: "🟢",
    medium: "🟡",
    high: "🔴",
  };
  const statusEmoji = task.completed ? "✅" : "⬜";

  let result = `${statusEmoji} ${priorityEmoji[task.priority]} #${task.id} ${task.title}`;
  if (task.description) result += `\n   ${task.description}`;
  if (task.dueDate) result += `\n   📅 Due: ${new Date(task.dueDate).toLocaleDateString()}`;
  if (task.tags.length > 0) result += `\n   🏷️ ${task.tags.join(", ")}`;
  if (task.completed && task.completedAt) {
    result += `\n   ✓ Completed: ${new Date(task.completedAt).toLocaleString()}`;
  }
  return result;
}

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case "create_task": {
        const { title, description, priority, dueDate, tags } = args as any;
        const tasks = await loadTasks();

        const newTask: Task = {
          id: tasks.length > 0 ? Math.max(...tasks.map((t) => t.id)) + 1 : 1,
          title,
          description,
          completed: false,
          priority: priority || "medium",
          dueDate: dueDate ? new Date(dueDate).toISOString() : undefined,
          tags: tags || [],
          createdAt: new Date().toISOString(),
        };

        tasks.push(newTask);
        await saveTasks(tasks);

        return {
          content: [{
            type: "text",
            text: `✅ Task created:\n\n${formatTask(newTask)}`,
          }],
        };
      }

      case "list_tasks": {
        const { status, priority, tag } = args as any;
        let tasks = await loadTasks();

        // Apply filters
        if (status === "pending") tasks = tasks.filter((t) => !t.completed);
        if (status === "completed") tasks = tasks.filter((t) => t.completed);
        if (priority) tasks = tasks.filter((t) => t.priority === priority);
        if (tag) tasks = tasks.filter((t) => t.tags.includes(tag));

        if (tasks.length === 0) {
          return {
            content: [{
              type: "text",
              text: "📋 No tasks found.",
            }],
          };
        }

        // Sort by priority and due date
        const priorityOrder = { high: 0, medium: 1, low: 2 };
        tasks.sort((a, b) => {
          if (a.completed !== b.completed) return a.completed ? 1 : -1;
          if (a.priority !== b.priority) {
            return priorityOrder[a.priority] - priorityOrder[b.priority];
          }
          return 0;
        });

        let result = `📋 Tasks (${tasks.length}):\n\n`;
        tasks.forEach((task) => {
          result += formatTask(task) + "\n\n";
        });

        return {
          content: [{ type: "text", text: result }],
        };
      }

      case "get_task": {
        const { id } = args as any;
        const tasks = await loadTasks();
        const task = tasks.find((t) => t.id === id);

        if (!task) {
          throw new Error(`Task #${id} not found`);
        }

        return {
          content: [{
            type: "text",
            text: `📋 Task Details:\n\n${formatTask(task)}`,
          }],
        };
      }

      case "update_task": {
        const { id, title, description, priority, dueDate, tags } = args as any;
        const tasks = await loadTasks();
        const task = tasks.find((t) => t.id === id);

        if (!task) {
          throw new Error(`Task #${id} not found`);
        }

        if (title) task.title = title;
        if (description !== undefined) task.description = description;
        if (priority) task.priority = priority;
        if (dueDate !== undefined) {
          task.dueDate = dueDate ? new Date(dueDate).toISOString() : undefined;
        }
        if (tags) task.tags = tags;

        await saveTasks(tasks);

        return {
          content: [{
            type: "text",
            text: `✅ Task updated:\n\n${formatTask(task)}`,
          }],
        };
      }

      case "complete_task": {
        const { id } = args as any;
        const tasks = await loadTasks();
        const task = tasks.find((t) => t.id === id);

        if (!task) {
          throw new Error(`Task #${id} not found`);
        }

        task.completed = true;
        task.completedAt = new Date().toISOString();
        await saveTasks(tasks);

        return {
          content: [{
            type: "text",
            text: `✅ Task completed:\n\n${formatTask(task)}`,
          }],
        };
      }

      case "delete_task": {
        const { id } = args as any;
        const tasks = await loadTasks();
        const index = tasks.findIndex((t) => t.id === id);

        if (index === -1) {
          throw new Error(`Task #${id} not found`);
        }

        const deletedTask = tasks.splice(index, 1)[0];
        await saveTasks(tasks);

        return {
          content: [{
            type: "text",
            text: `🗑️ Task deleted: #${id} ${deletedTask.title}`,
          }],
        };
      }

      case "search_tasks": {
        const { query } = args as any;
        const tasks = await loadTasks();

        const matches = tasks.filter((task) => {
          const searchText = `${task.title} ${task.description} ${task.tags.join(" ")}`.toLowerCase();
          return searchText.includes(query.toLowerCase());
        });

        if (matches.length === 0) {
          return {
            content: [{
              type: "text",
              text: `🔍 No tasks found matching "${query}"`,
            }],
          };
        }

        let result = `🔍 Search Results (${matches.length}):\n\n`;
        matches.forEach((task) => {
          result += formatTask(task) + "\n\n";
        });

        return {
          content: [{ type: "text", text: result }],
        };
      }

      case "get_statistics": {
        const tasks = await loadTasks();
        const completed = tasks.filter((t) => t.completed).length;
        const pending = tasks.length - completed;
        const high = tasks.filter((t) => !t.completed && t.priority === "high").length;
        const medium = tasks.filter((t) => !t.completed && t.priority === "medium").length;
        const low = tasks.filter((t) => !t.completed && t.priority === "low").length;

        const overdue = tasks.filter((t) => {
          return !t.completed && t.dueDate && new Date(t.dueDate) < new Date();
        }).length;

        const result = `📊 Task Statistics:

Total Tasks: ${tasks.length}
✅ Completed: ${completed}
⬜ Pending: ${pending}

Pending by Priority:
🔴 High: ${high}
🟡 Medium: ${medium}
🟢 Low: ${low}

⚠️ Overdue: ${overdue}`;

        return {
          content: [{ type: "text", text: result }],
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
  console.error("Task Manager MCP Server running on stdio");
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
