/**
 * Winston-based logging for the CloudWatch MCP Server
 *
 * JSON format for structured logging with standard fields:
 * - @timestamp: ISO8601 timestamp
 * - level: log level (error, warn, info, debug)
 * - message: log message
 */

import winston from "winston";

// Log level from environment, default to "info"
const LOG_LEVEL = process.env.LOG_LEVEL?.toLowerCase() || "info";

/**
 * JSON format for structured logging
 */
const jsonFormat = winston.format.combine(
  winston.format.timestamp(),
  winston.format.printf((info) => {
    const { level, message, timestamp, ...meta } = info;
    
    const logEntry: Record<string, unknown> = {
      "@timestamp": timestamp,
      level,
      message,
    };

    // Flatten metadata into log entry
    if (Object.keys(meta).length > 0) {
      Object.assign(logEntry, meta);
    }

    return JSON.stringify(logEntry);
  })
);

/**
 * Winston logger instance - outputs JSON
 */
export const logger = winston.createLogger({
  level: LOG_LEVEL,
  format: jsonFormat,
  transports: [
    new winston.transports.Console({
      stderrLevels: ["error", "warn"],
    }),
  ],
});

/**
 * Set the logging mode based on transport type
 * @param isStdioMode - If true, all logs go to stderr; otherwise stdout
 */
export function setLoggingMode(isStdioMode: boolean): void {
  logger.clear();

  if (isStdioMode) {
    // stdio mode: all logs to stderr (stdout reserved for MCP protocol)
    logger.add(
      new winston.transports.Console({
        stderrLevels: ["error", "warn", "info", "debug"],
      })
    );
  } else {
    // HTTP mode: errors/warnings to stderr, info/debug to stdout
    logger.add(
      new winston.transports.Console({
        stderrLevels: ["error", "warn"],
      })
    );
  }
}

/**
 * Get current log level
 */
export function getLogLevel(): string {
  return LOG_LEVEL;
}

/**
 * FastMCP logger adapter - routes FastMCP logs through Winston
 */
export const fastMcpLogger = {
  debug: (...args: unknown[]) => {
    logger.debug(args.map(String).join(" "));
  },
  error: (...args: unknown[]) => {
    logger.error(args.map(String).join(" "));
  },
  info: (...args: unknown[]) => {
    logger.info(args.map(String).join(" "));
  },
  log: (...args: unknown[]) => {
    logger.info(args.map(String).join(" "));
  },
  warn: (...args: unknown[]) => {
    logger.warn(args.map(String).join(" "));
  },
};

