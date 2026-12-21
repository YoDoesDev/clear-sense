const { rateLimit } = require("express-rate-limit");

// General limiter for all /api routes
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 100, // max 100 requests per IP per window
  standardHeaders: "draft-8", // combined RateLimit header
  legacyHeaders: false, // disable X-RateLimit-* headers
  message: {
    error: "Too many requests. Please try again in a few minutes.",
  },
});

module.exports = { apiLimiter };
