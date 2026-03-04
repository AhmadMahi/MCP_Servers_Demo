#!/usr/bin/env node

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  Tool,
} from "@modelcontextprotocol/sdk/types.js";
import PDFDocument from "pdfkit";
import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUTPUT_DIR = path.join(__dirname, "..", "data", "prereads");

// Ensure output directory exists
await fs.promises.mkdir(OUTPUT_DIR, { recursive: true });

const TOOLS: Tool[] = [
  {
    name: "save_as_pdf",
    description: "Take any content and save it as a professionally formatted PDF document",
    inputSchema: {
      type: "object",
      properties: {
        title: {
          type: "string",
          description: "Document title/heading",
        },
        content: {
          type: "string",
          description: "The main content to save as PDF (supports paragraphs, will be auto-formatted)",
        },
        filename: {
          type: "string",
          description: "Optional custom filename (without .pdf extension)",
        },
      },
      required: ["title", "content"],
    },
  },
  {
    name: "list_prereads",
    description: "List all generated PDF documents",
    inputSchema: {
      type: "object",
      properties: {},
    },
  },
];

const server = new Server(
  {
    name: "preread-generator-mcp-server",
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

function sanitizeFilename(title: string): string {
  return title.replace(/[^a-z0-9_-]/gi, "_").toLowerCase();
}

function parseContent(content: string): {
  paragraphs: string[];
  sections: Array<{ title: string; content: string }>;
  keyPoints: string[];
} {
  const lines = content.split("\n").filter((line) => line.trim());
  const paragraphs: string[] = [];
  const sections: Array<{ title: string; content: string }> = [];
  const keyPoints: string[] = [];

  let currentSection: { title: string; content: string } | null = null;

  for (const line of lines) {
    const trimmed = line.trim();

    // Detect bullet points or list items
    if (
      trimmed.match(/^[-*•]\s/) ||
      trimmed.match(/^\d+\.\s/) ||
      trimmed.toLowerCase().startsWith("- ")
    ) {
      keyPoints.push(trimmed.replace(/^[-*•\d\.]\s*/, ""));
    }
    // Detect section headers (lines that are short and followed by content)
    else if (
      trimmed.length < 60 &&
      trimmed.length > 3 &&
      !trimmed.endsWith(".") &&
      (trimmed.match(/^[A-Z]/) || trimmed.includes(":"))
    ) {
      if (currentSection) {
        sections.push(currentSection);
      }
      currentSection = {
        title: trimmed.replace(/:$/, ""),
        content: "",
      };
    }
    // Regular content
    else if (trimmed.length > 0) {
      if (currentSection) {
        currentSection.content += (currentSection.content ? " " : "") + trimmed;
      } else {
        paragraphs.push(trimmed);
      }
    }
  }

  if (currentSection && currentSection.content) {
    sections.push(currentSection);
  }

  return { paragraphs, sections, keyPoints };
}

async function createPDF(
  filename: string,
  title: string,
  content: string
): Promise<string> {
  return new Promise((resolve, reject) => {
    const filepath = path.join(OUTPUT_DIR, filename);
    const doc = new PDFDocument({
      size: "A4",
      margins: { top: 60, bottom: 60, left: 60, right: 60 },
    });

    const stream = fs.createWriteStream(filepath);
    doc.pipe(stream);

    // Parse the content intelligently
    const parsed = parseContent(content);

    // Header with decorative top bar
    doc.rect(0, 0, 595, 8).fill("#3498DB");

    doc.moveDown(2);

    // Title
    doc
      .fontSize(26)
      .fillColor("#2C3E50")
      .font("Helvetica-Bold")
      .text(title, { align: "center" });

    doc.moveDown(0.3);

    // Metadata bar
    doc
      .fontSize(9)
      .fillColor("#7F8C8D")
      .font("Helvetica")
      .text(`Generated: ${new Date().toLocaleString()}`, { align: "center" });

    doc.moveDown(1.5);

    // Decorative line
    doc
      .moveTo(60, doc.y)
      .lineTo(535, doc.y)
      .lineWidth(0.5)
      .stroke("#BDC3C7");
    doc.moveDown(1.5);

    // Main paragraphs
    if (parsed.paragraphs.length > 0) {
      parsed.paragraphs.forEach((para) => {
        doc
          .fontSize(11)
          .fillColor("#34495E")
          .font("Helvetica")
          .text(para, {
            align: "justify",
            lineGap: 5,
          });
        doc.moveDown(0.8);
      });
    }

    // Sections with headers
    if (parsed.sections.length > 0) {
      parsed.sections.forEach((section) => {
        // Section header with background
        const sectionY = doc.y;
        doc
          .rect(55, sectionY - 5, 485, 25)
          .fill("#ECF0F1");

        doc
          .fontSize(13)
          .fillColor("#2C3E50")
          .font("Helvetica-Bold")
          .text(section.title, 65, sectionY);

        doc.moveDown(1.5);

        // Section content
        doc
          .fontSize(11)
          .fillColor("#34495E")
          .font("Helvetica")
          .text(section.content, {
            align: "justify",
            lineGap: 5,
          });
        doc.moveDown(1.2);
      });
    }

    // Key Points section
    if (parsed.keyPoints.length > 0) {
      doc.moveDown(0.5);

      const keyPointsY = doc.y;
      doc
        .rect(55, keyPointsY - 5, 485, 25)
        .fill("#E8F5E9");

      doc
        .fontSize(13)
        .fillColor("#27AE60")
        .font("Helvetica-Bold")
        .text("Key Points", 65, keyPointsY);

      doc.moveDown(1.5);

      parsed.keyPoints.forEach((point) => {
        const bullet = "■";
        doc
          .fontSize(11)
          .fillColor("#27AE60")
          .font("Helvetica-Bold")
          .text(bullet, 70, doc.y, { continued: true, width: 15 })
          .fillColor("#34495E")
          .font("Helvetica")
          .text(point, { width: 455, lineGap: 3 });
        doc.moveDown(0.5);
      });
    }

    // Footer on all pages
    const pageCount = doc.bufferedPageRange().count;
    for (let i = 0; i < pageCount; i++) {
      doc.switchToPage(i);

      // Bottom decorative bar
      doc
        .rect(0, doc.page.height - 8, 595, 8)
        .fill("#3498DB");

      // Page number
      doc
        .fontSize(8)
        .fillColor("#95A5A6")
        .text(
          `Page ${i + 1} of ${pageCount}`,
          50,
          doc.page.height - 25,
          { align: "center" }
        );
    }

    doc.end();

    stream.on("finish", () => resolve(filepath));
    stream.on("error", reject);
  });
}

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case "save_as_pdf": {
        const { title, content, filename } = args as any;

        const customFilename = filename
          ? `${sanitizeFilename(filename)}_${Date.now()}.pdf`
          : `${sanitizeFilename(title)}_${Date.now()}.pdf`;

        const filepath = await createPDF(customFilename, title, content);

        const stats = await fs.promises.stat(filepath);
        const fileSize = (stats.size / 1024).toFixed(2);

        return {
          content: [{
            type: "text",
            text: `✅ PDF Document Created Successfully!

📄 Title: ${title}
📁 File: ${path.basename(filepath)}
💾 Size: ${fileSize} KB
📍 Location: ${filepath}

Your content has been beautifully formatted and saved as a professional PDF document.`,
          }],
        };
      }

      case "list_prereads": {
        const files = await fs.promises.readdir(OUTPUT_DIR);
        const pdfFiles = files.filter((f) => f.endsWith(".pdf"));

        if (pdfFiles.length === 0) {
          return {
            content: [{
              type: "text",
              text: "📂 No PDF documents found yet. Create your first one using 'save_as_pdf'!",
            }],
          };
        }

        const fileStats = await Promise.all(
          pdfFiles.map(async (file) => {
            const filepath = path.join(OUTPUT_DIR, file);
            const stats = await fs.promises.stat(filepath);
            return {
              name: file,
              size: (stats.size / 1024).toFixed(2),
              created: stats.birthtime.toLocaleString(),
            };
          })
        );

        fileStats.sort((a, b) => new Date(b.created).getTime() - new Date(a.created).getTime());

        let result = `📚 PDF Documents (${pdfFiles.length}):\n\n`;
        fileStats.forEach((file, idx) => {
          result += `${idx + 1}. 📄 ${file.name}\n`;
          result += `   💾 Size: ${file.size} KB\n`;
          result += `   📅 Created: ${file.created}\n\n`;
        });
        result += `\n📍 Location: ${OUTPUT_DIR}`;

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

async function runServer() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Pre-Read PDF Generator MCP Server running on stdio");
}

runServer().catch((error) => {
  console.error("Fatal error running server:", error);
  process.exit(1);
});
