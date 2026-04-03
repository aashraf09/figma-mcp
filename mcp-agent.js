process.env.DOTENV_CONFIG_SILENT = "true";
process.env.DOTENV_QUIET = "true";
process.env.DOTENVX_QUIET = "1";

import pino from "pino";

const logger = pino({
  level: process.env.LOG_LEVEL || "info",
  transport: {
    target: "pino/lib/worker.js",
    options: { destination: 2 },
  },
});
const { Server } = await import("@modelcontextprotocol/sdk/server/index.js");
const { StdioServerTransport } =
  await import("@modelcontextprotocol/sdk/server/stdio.js");
const { CallToolRequestSchema, ListToolsRequestSchema } =
  await import("@modelcontextprotocol/sdk/types.js");

const originalLog = console.log;
const originalInfo = console.info;
console.log = (...args) => logger.info(...args);
console.info = (...args) => logger.info(...args);

const { buildResponsiveScreens, listScreens, fetchFile } =
  await import("./src/services/figma.service.js");

const server = new Server(
  {
    name: "figma-mcp-v2",
    version: "2.0.0",
  },
  {
    capabilities: {
      tools: {},
    },
  },
);

server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: "fetch_file",
        description: "Fetch a complete Figma file document structure",
        inputSchema: {
          type: "object",
          properties: {
            fileId: { type: "string", description: "The Figma file ID" },
          },
          required: ["fileId"],
        },
      },
      {
        name: "list_screens",
        description:
          "List all screens (frames) in a Figma file organized by page",
        inputSchema: {
          type: "object",
          properties: {
            fileId: { type: "string", description: "The Figma file ID" },
          },
          required: ["fileId"],
        },
      },
      {
        name: "build_responsive_screens",
        description: "Fetch and process screens with responsive strategies",
        inputSchema: {
          type: "object",
          properties: {
            fileId: { type: "string", description: "The Figma file ID" },
            format: {
              type: "string",
              enum: ["full", "simple"],
              default: "full",
              description: "The output format",
            },
          },
          required: ["fileId"],
        },
      },
    ],
  };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;
  const fileId = args?.fileId;

  if (!fileId) {
    throw new Error("fileId is required");
  }

  try {
    logger.info({ tool: name, fileId }, "Executing tool");

    let data;
    switch (name) {
      case "fetch_file":
        data = await fetchFile(fileId);
        break;

      case "list_screens":
        data = await listScreens(fileId);
        break;

      case "build_responsive_screens":
        data = await buildResponsiveScreens(fileId);
        if (args?.format === "simple") {
          data = data.map((s) => ({
            name: s.name,
            responsiveStrategy: s.responsiveStrategy,
            hasDesktop: !!s.desktop,
            hasMobile: !!s.mobile,
          }));
        }
        break;

      default:
        throw new Error(`Unknown tool: ${name}`);
    }

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(data, null, 2),
        },
      ],
    };
  } catch (error) {
    logger.error({ error: error.message, tool: name }, "Tool execution failed");
    return {
      isError: true,
      content: [
        {
          type: "text",
          text: `Error: ${error.message}`,
        },
      ],
    };
  }
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  logger.info("Figma MCP Server (v2) started on stdio");
}

main().catch((error) => {
  logger.error(error, "Failed to start Figma MCP Server");
  process.exit(1);
});
