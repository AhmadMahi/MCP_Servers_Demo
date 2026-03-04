#!/usr/bin/env node

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  Tool,
} from "@modelcontextprotocol/sdk/types.js";
import sharp from "sharp";

const TOOLS: Tool[] = [
  {
    name: "resize_image",
    description: "Resize an image to specified dimensions",
    inputSchema: {
      type: "object",
      properties: {
        inputPath: { type: "string", description: "Input image path" },
        outputPath: { type: "string", description: "Output image path" },
        width: { type: "number", description: "Target width in pixels" },
        height: { type: "number", description: "Target height in pixels" },
        fit: {
          type: "string",
          enum: ["cover", "contain", "fill", "inside", "outside"],
          default: "cover",
          description: "How to fit image in dimensions",
        },
      },
      required: ["inputPath", "outputPath", "width", "height"],
    },
  },
  {
    name: "convert_format",
    description: "Convert image to different format",
    inputSchema: {
      type: "object",
      properties: {
        inputPath: { type: "string", description: "Input image path" },
        outputPath: { type: "string", description: "Output image path" },
        format: {
          type: "string",
          enum: ["jpeg", "png", "webp", "avif", "tiff", "gif"],
          description: "Target format",
        },
        quality: {
          type: "number",
          default: 80,
          description: "Quality (1-100 for JPEG/WebP)",
        },
      },
      required: ["inputPath", "outputPath", "format"],
    },
  },
  {
    name: "get_image_metadata",
    description: "Get image metadata and information",
    inputSchema: {
      type: "object",
      properties: {
        path: { type: "string", description: "Image path" },
      },
      required: ["path"],
    },
  },
  {
    name: "create_thumbnail",
    description: "Create a thumbnail from an image",
    inputSchema: {
      type: "object",
      properties: {
        inputPath: { type: "string", description: "Input image path" },
        outputPath: { type: "string", description: "Output thumbnail path" },
        size: {
          type: "number",
          default: 200,
          description: "Thumbnail size (square)",
        },
      },
      required: ["inputPath", "outputPath"],
    },
  },
  {
    name: "rotate_image",
    description: "Rotate an image by specified degrees",
    inputSchema: {
      type: "object",
      properties: {
        inputPath: { type: "string", description: "Input image path" },
        outputPath: { type: "string", description: "Output image path" },
        angle: {
          type: "number",
          description: "Rotation angle in degrees (0-360)",
        },
      },
      required: ["inputPath", "outputPath", "angle"],
    },
  },
  {
    name: "apply_filter",
    description: "Apply filters to an image",
    inputSchema: {
      type: "object",
      properties: {
        inputPath: { type: "string", description: "Input image path" },
        outputPath: { type: "string", description: "Output image path" },
        filter: {
          type: "string",
          enum: ["grayscale", "blur", "sharpen", "negative", "sepia"],
          description: "Filter to apply",
        },
        intensity: {
          type: "number",
          default: 1,
          description: "Filter intensity (for blur: radius)",
        },
      },
      required: ["inputPath", "outputPath", "filter"],
    },
  },
  {
    name: "crop_image",
    description: "Crop an image to specified region",
    inputSchema: {
      type: "object",
      properties: {
        inputPath: { type: "string", description: "Input image path" },
        outputPath: { type: "string", description: "Output image path" },
        left: { type: "number", description: "Left offset" },
        top: { type: "number", description: "Top offset" },
        width: { type: "number", description: "Crop width" },
        height: { type: "number", description: "Crop height" },
      },
      required: ["inputPath", "outputPath", "left", "top", "width", "height"],
    },
  },
  {
    name: "add_watermark",
    description: "Add text watermark to an image",
    inputSchema: {
      type: "object",
      properties: {
        inputPath: { type: "string", description: "Input image path" },
        outputPath: { type: "string", description: "Output image path" },
        text: { type: "string", description: "Watermark text" },
        position: {
          type: "string",
          enum: ["top-left", "top-right", "bottom-left", "bottom-right", "center"],
          default: "bottom-right",
          description: "Watermark position",
        },
      },
      required: ["inputPath", "outputPath", "text"],
    },
  },
];

const server = new Server(
  {
    name: "image-processing-mcp-server",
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
      case "resize_image": {
        const { inputPath, outputPath, width, height, fit } = args as any;

        await sharp(inputPath)
          .resize(width, height, { fit: fit || "cover" })
          .toFile(outputPath);

        return {
          content: [{
            type: "text",
            text: `✅ Image resized: ${outputPath}\nDimensions: ${width}x${height}px`,
          }],
        };
      }

      case "convert_format": {
        const { inputPath, outputPath, format, quality } = args as any;

        let pipeline = sharp(inputPath);

        switch (format) {
          case "jpeg":
            pipeline = pipeline.jpeg({ quality: quality || 80 });
            break;
          case "png":
            pipeline = pipeline.png();
            break;
          case "webp":
            pipeline = pipeline.webp({ quality: quality || 80 });
            break;
          case "avif":
            pipeline = pipeline.avif({ quality: quality || 80 });
            break;
          case "tiff":
            pipeline = pipeline.tiff();
            break;
          case "gif":
            pipeline = pipeline.gif();
            break;
        }

        await pipeline.toFile(outputPath);

        return {
          content: [{
            type: "text",
            text: `✅ Image converted to ${format.toUpperCase()}: ${outputPath}`,
          }],
        };
      }

      case "get_image_metadata": {
        const { path } = args as any;

        const metadata = await sharp(path).metadata();

        const info = `🖼️ Image Metadata: ${path}

Format: ${metadata.format?.toUpperCase()}
Dimensions: ${metadata.width}x${metadata.height}px
Color Space: ${metadata.space}
Channels: ${metadata.channels}
Has Alpha: ${metadata.hasAlpha ? "Yes" : "No"}
Orientation: ${metadata.orientation || "Normal"}
Size: ${metadata.size ? (metadata.size / 1024).toFixed(2) + " KB" : "N/A"}`;

        return {
          content: [{ type: "text", text: info }],
        };
      }

      case "create_thumbnail": {
        const { inputPath, outputPath, size } = args as any;
        const thumbSize = size || 200;

        await sharp(inputPath)
          .resize(thumbSize, thumbSize, { fit: "cover" })
          .toFile(outputPath);

        return {
          content: [{
            type: "text",
            text: `✅ Thumbnail created: ${outputPath}\nSize: ${thumbSize}x${thumbSize}px`,
          }],
        };
      }

      case "rotate_image": {
        const { inputPath, outputPath, angle } = args as any;

        await sharp(inputPath).rotate(angle).toFile(outputPath);

        return {
          content: [{
            type: "text",
            text: `✅ Image rotated ${angle}°: ${outputPath}`,
          }],
        };
      }

      case "apply_filter": {
        const { inputPath, outputPath, filter, intensity } = args as any;

        let pipeline = sharp(inputPath);

        switch (filter) {
          case "grayscale":
            pipeline = pipeline.grayscale();
            break;
          case "blur":
            pipeline = pipeline.blur(intensity || 5);
            break;
          case "sharpen":
            pipeline = pipeline.sharpen();
            break;
          case "negative":
            pipeline = pipeline.negate();
            break;
          case "sepia":
            pipeline = pipeline.tint({ r: 112, g: 66, b: 20 });
            break;
        }

        await pipeline.toFile(outputPath);

        return {
          content: [{
            type: "text",
            text: `✅ Filter applied (${filter}): ${outputPath}`,
          }],
        };
      }

      case "crop_image": {
        const { inputPath, outputPath, left, top, width, height } = args as any;

        await sharp(inputPath)
          .extract({ left, top, width, height })
          .toFile(outputPath);

        return {
          content: [{
            type: "text",
            text: `✅ Image cropped: ${outputPath}\nRegion: ${width}x${height}px at (${left}, ${top})`,
          }],
        };
      }

      case "add_watermark": {
        const { inputPath, outputPath, text, position } = args as any;

        // Get image dimensions
        const metadata = await sharp(inputPath).metadata();
        const width = metadata.width!;
        const height = metadata.height!;

        // Create SVG watermark
        let x = 10,
          y = 10;
        const pos = position || "bottom-right";

        switch (pos) {
          case "top-right":
            x = width - 200;
            y = 30;
            break;
          case "bottom-left":
            x = 10;
            y = height - 30;
            break;
          case "bottom-right":
            x = width - 200;
            y = height - 30;
            break;
          case "center":
            x = width / 2 - 100;
            y = height / 2;
            break;
        }

        const svgWatermark = Buffer.from(`
          <svg width="${width}" height="${height}">
            <text x="${x}" y="${y}" font-size="24" fill="white" opacity="0.7" font-family="Arial">
              ${text}
            </text>
          </svg>
        `);

        await sharp(inputPath)
          .composite([{ input: svgWatermark, top: 0, left: 0 }])
          .toFile(outputPath);

        return {
          content: [{
            type: "text",
            text: `✅ Watermark added: ${outputPath}\nText: "${text}" at ${pos}`,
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
  console.error("Image Processing MCP Server running on stdio");
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
