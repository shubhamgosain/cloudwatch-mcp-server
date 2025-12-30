#!/usr/bin/env node

/**
 * CloudWatch MCP Server
 *
 * A standalone MCP server for AWS CloudWatch tools.
 * Query metrics, list namespaces, describe alarms, and more.
 *
 * Authentication uses AWS default credential chain:
 * - IAM role (ECS, EC2, Lambda)
 * - Environment variables (AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY)
 * - ~/.aws/credentials file
 */

import { FastMCP } from "fastmcp";

// Library imports
import {
  logger,
  setLoggingMode,
  getLogLevel,
  fastMcpLogger,
} from "./lib/logging.js";

// Tool imports - AWS CloudWatch
import {
  awsCwHealthCheckTool,
  awsCwQueryMetricTool,
  awsCwListNamespacesTool,
  awsCwListMetricsTool,
  awsCwListDimensionValuesTool,
  awsCwDescribeAlarmsTool,
} from "./tools/cloudwatch/index.js";

// ============================================================================
// Constants
// ============================================================================

const VERSION = "1.0.0";
const SERVER_NAME = "CloudWatch MCP Server";

// ============================================================================
// MCP Server Setup
// ============================================================================

const server = new FastMCP({
  name: SERVER_NAME,
  version: VERSION,
  logger: fastMcpLogger,
});

// Register AWS CloudWatch tools
server.addTool(awsCwHealthCheckTool);
server.addTool(awsCwQueryMetricTool);
server.addTool(awsCwListNamespacesTool);
server.addTool(awsCwListMetricsTool);
server.addTool(awsCwListDimensionValuesTool);
server.addTool(awsCwDescribeAlarmsTool);

// ============================================================================
// CLI Argument Parsing
// ============================================================================

function parseArgs(): { transport: "stdio" | "httpStream"; port: number } {
  const args = process.argv.slice(2);
  let transport: "stdio" | "httpStream" = "stdio";
  let port = 8080;

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--transport" || arg === "-t") {
      const value = args[++i];
      if (value === "sse" || value === "http" || value === "httpStream") {
        transport = "httpStream";
      } else if (value === "stdio") {
        transport = "stdio";
      }
    } else if (arg === "--port" || arg === "-p") {
      port = parseInt(args[++i], 10);
    } else if (arg === "--help" || arg === "-h") {
      console.log(`
${SERVER_NAME} v${VERSION}

Usage: cloudwatch-mcp-server [options]

Options:
  -t, --transport <type>  Transport type: stdio (default) or http/sse/httpStream
  -p, --port <number>     Port for HTTP transport (default: 8080)
  -h, --help              Show this help message

Environment Variables:
  AWS_REGION              AWS region (default: us-east-1)
  AWS_ACCESS_KEY_ID       AWS access key (or use IAM role/credentials file)
  AWS_SECRET_ACCESS_KEY   AWS secret key (or use IAM role/credentials file)
  LOG_LEVEL               Log level: debug, info, warn, error (default: info)
  MCP_TRANSPORT           Transport type (alternative to --transport)
  MCP_PORT                Port (alternative to --port)

Examples:
  # Run with stdio transport (for Claude Desktop, Cursor, etc.)
  cloudwatch-mcp-server

  # Run with HTTP transport
  cloudwatch-mcp-server --transport http --port 3000

  # Run with environment variables
  AWS_REGION=eu-west-1 cloudwatch-mcp-server
`);
      process.exit(0);
    }
  }

  // Environment variable overrides
  if (process.env.MCP_TRANSPORT) {
    const envTransport = process.env.MCP_TRANSPORT.toLowerCase();
    if (["sse", "http", "httpstream"].includes(envTransport)) {
      transport = "httpStream";
    } else if (envTransport === "stdio") {
      transport = "stdio";
    }
  }
  if (process.env.MCP_PORT) {
    port = parseInt(process.env.MCP_PORT, 10);
  }

  return { transport, port };
}

// ============================================================================
// Main Entry Point
// ============================================================================

async function main() {
  const { transport, port } = parseArgs();

  setLoggingMode(transport === "stdio");

  logger.info(`Starting ${SERVER_NAME} v${VERSION}`);
  logger.info(`Transport: ${transport}`);
  logger.info(`Log Level: ${getLogLevel()}`);
  logger.info(`AWS Region: ${process.env.AWS_REGION || process.env.AWS_DEFAULT_REGION || "us-east-1"}`);
  logger.info(`Tools: 6 CloudWatch tools available`);

  if (transport === "httpStream") {
    await server.start({
      transportType: "httpStream",
      httpStream: {
        port: port,
        host: "0.0.0.0",
      },
    });
    logger.info(`Server listening on http://0.0.0.0:${port}`);
  } else {
    await server.start({ transportType: "stdio" });
  }
}

main().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});

