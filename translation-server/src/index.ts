#!/usr/bin/env node

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  Tool,
} from "@modelcontextprotocol/sdk/types.js";
import { v2 } from "@google-cloud/translate";

const translate = new v2.Translate();

// Common language codes
const LANGUAGES = {
  en: "English",
  es: "Spanish",
  fr: "French",
  de: "German",
  it: "Italian",
  pt: "Portuguese",
  ru: "Russian",
  ja: "Japanese",
  ko: "Korean",
  zh: "Chinese (Simplified)",
  "zh-TW": "Chinese (Traditional)",
  ar: "Arabic",
  hi: "Hindi",
  tr: "Turkish",
  nl: "Dutch",
  pl: "Polish",
  sv: "Swedish",
  no: "Norwegian",
  da: "Danish",
  fi: "Finnish",
  el: "Greek",
  he: "Hebrew",
  th: "Thai",
  vi: "Vietnamese",
  id: "Indonesian",
  ms: "Malay",
  uk: "Ukrainian",
  cs: "Czech",
  ro: "Romanian",
  hu: "Hungarian",
};

const TOOLS: Tool[] = [
  {
    name: "translate_text",
    description: "Translate text from one language to another",
    inputSchema: {
      type: "object",
      properties: {
        text: { type: "string", description: "Text to translate" },
        targetLanguage: {
          type: "string",
          description: "Target language code (e.g., 'es', 'fr', 'de')",
        },
        sourceLanguage: {
          type: "string",
          description: "Source language code (auto-detect if not specified)",
        },
      },
      required: ["text", "targetLanguage"],
    },
  },
  {
    name: "detect_language",
    description: "Detect the language of given text",
    inputSchema: {
      type: "object",
      properties: {
        text: { type: "string", description: "Text to analyze" },
      },
      required: ["text"],
    },
  },
  {
    name: "list_languages",
    description: "List all supported languages",
    inputSchema: {
      type: "object",
      properties: {},
    },
  },
  {
    name: "translate_batch",
    description: "Translate multiple texts at once",
    inputSchema: {
      type: "object",
      properties: {
        texts: {
          type: "array",
          items: { type: "string" },
          description: "Array of texts to translate",
        },
        targetLanguage: { type: "string", description: "Target language code" },
        sourceLanguage: {
          type: "string",
          description: "Source language code (auto-detect if not specified)",
        },
      },
      required: ["texts", "targetLanguage"],
    },
  },
];

const server = new Server(
  {
    name: "translation-mcp-server",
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
      case "translate_text": {
        const { text, targetLanguage, sourceLanguage } = args as any;

        const options: any = { to: targetLanguage };
        if (sourceLanguage) {
          options.from = sourceLanguage;
        }

        const [translation] = await translate.translate(text, options);

        const sourceLang = sourceLanguage || "auto-detected";
        const targetLang = LANGUAGES[targetLanguage as keyof typeof LANGUAGES] || targetLanguage;

        return {
          content: [{
            type: "text",
            text: `🌐 Translation (${sourceLang} → ${targetLang}):\n\n"${translation}"`,
          }],
        };
      }

      case "detect_language": {
        const { text } = args as any;

        const [detections] = await translate.detect(text);
        const detection = Array.isArray(detections) ? detections[0] : detections;

        const languageName =
          LANGUAGES[detection.language as keyof typeof LANGUAGES] || detection.language;
        const confidence = (detection.confidence * 100).toFixed(0);

        return {
          content: [{
            type: "text",
            text: `🔍 Language Detection:\n\nLanguage: ${languageName} (${detection.language})\nConfidence: ${confidence}%`,
          }],
        };
      }

      case "list_languages": {
        const supportedLanguages = Object.entries(LANGUAGES)
          .map(([code, name]) => `${code}: ${name}`)
          .join("\n");

        return {
          content: [{
            type: "text",
            text: `🌍 Supported Languages (${Object.keys(LANGUAGES).length}):\n\n${supportedLanguages}`,
          }],
        };
      }

      case "translate_batch": {
        const { texts, targetLanguage, sourceLanguage } = args as any;

        const options: any = { to: targetLanguage };
        if (sourceLanguage) {
          options.from = sourceLanguage;
        }

        const [translations] = await translate.translate(texts, options);
        const translationList = Array.isArray(translations)
          ? translations
          : [translations];

        let result = `🌐 Batch Translation (${texts.length} texts → ${targetLanguage}):\n\n`;
        translationList.forEach((trans: string, idx: number) => {
          result += `${idx + 1}. "${trans}"\n`;
        });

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
  console.error("Translation MCP Server running on stdio");
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
