/**
 * Drop-in Express logging middleware for Render.
 *
 * Captures:
 *   1. Incoming HTTP requests (method, path, status code, duration)
 *   2. Standard console.log / console.warn / console.error calls
 *
 * Usage in your main server file (e.g., index.js / app.js):
 *   const express = require("express");
 *   const { requestLogger, logsEndpoint } = require("./log_middleware");
 *
 *   const app = express();
 *   app.use(requestLogger);
 *   app.get("/logs", logsEndpoint);
 */

const MAX_LOGS = Number(process.env.MAX_LOGS || 500);
const LOG_TOKEN = (process.env.LOG_TOKEN || "").trim();

const logBuffer = [];

function formatArg(arg) {
  if (arg instanceof Error) return arg.stack || arg.message;
  if (typeof arg === "object" && arg !== null) {
    try {
      return JSON.stringify(arg);
    } catch {
      return String(arg);
    }
  }
  return String(arg);
}

function pushLog(level, args) {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message: args.map(formatArg).join(" "),
  };

  logBuffer.push(entry);
  if (logBuffer.length > MAX_LOGS) {
    logBuffer.shift();
  }
}

// Install the console bridge once, because hot reload or repeated module loads
// must not wrap console methods more than once.
const originalLog = console.log.bind(console);
const originalWarn = console.warn.bind(console);
const originalError = console.error.bind(console);

if (!global.__renderLogHookInstalled) {
  global.__renderLogHookInstalled = true;

  console.log = (...args) => {
    pushLog("INFO", args);
    originalLog(...args);
  };

  console.warn = (...args) => {
    pushLog("WARN", args);
    originalWarn(...args);
  };

  console.error = (...args) => {
    pushLog("ERROR", args);
    originalError(...args);
  };
}

/**
 * Middleware that logs each HTTP request when the response finishes.
 */
function requestLogger(req, res, next) {
  const start = Date.now();

  res.on("finish", () => {
    const durationMs = Date.now() - start;
    // Skip noisy polling of the /logs endpoint itself
    if (req.path === "/logs") return;

    const line = `${req.method} ${req.originalUrl} ${res.statusCode} - ${durationMs}ms`;
    if (res.statusCode >= 500) {
      console.error(line);
    } else if (res.statusCode >= 400) {
      console.warn(line);
    } else {
      console.log(line);
    }
  });

  next();
}

/**
 * Route handler to serve buffered logs at GET /logs
 */
function logsEndpoint(req, res) {
  if (LOG_TOKEN) {
    const authHeader = req.headers.authorization || "";
    const tokenQuery = req.query?.token;
    const isAuthorized =
      authHeader === `Bearer ${LOG_TOKEN}` || tokenQuery === LOG_TOKEN;

    if (!isAuthorized) {
      return res.status(401).json({
        error: "Unauthorized. Provide Bearer token or ?token=...",
      });
    }
  }

  const rawLimit = Number(req.query?.limit || 100);
  const limit = Math.max(
    1,
    Math.min(Number.isNaN(rawLimit) ? 100 : rawLimit, MAX_LOGS)
  );

  const logs = logBuffer.slice(-limit);
  return res.json({ count: logs.length, logs });
}

module.exports = {
  requestLogger,
  logsEndpoint,
  logBuffer,
};