const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const dotenv = require("dotenv");

const ingestDocRoute = require("./routes/ingestDoc");
const askRoute = require("./routes/ask");
const transcribeRoute = require("./routes/transcribe");
const saveTranscriptRoute = require("./routes/saveTranscript");

const { requestLogger, logsEndpoint } = require("./middleware-and-services/logger");
const { apiLimiter } = require("./middleware-and-services/rateLimiter");
const {
  createGuestSession,
  rotateSession,
  requireAuth,
} = require("./middleware-and-services/sessionAuth");

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.set("trust proxy", 1);

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use(requestLogger);

app.get("/logs", logsEndpoint);

app.get("/", (req, res) => {
  res.json({
    app: "SunoPadho / Setu",
    status: "ok",
    message: "Backend is running.",
  });
});

app.use("/api", apiLimiter);

// Issue initial guest session (access + refresh tokens)
app.post("/api/session", async (req, res) => {
  try {
    const session = await createGuestSession();
    res.json(session);
  } catch (err) {
    console.error("Session creation error:", err);
    res.status(500).json({ error: "Could not initialize session." });
  }
});

// Rotate refresh token for a new access + refresh token pair
app.post("/api/refresh", async (req, res) => {
  try {
    const { refreshToken } = req.body || {};
    if (!refreshToken) {
      return res.status(400).json({ error: "refreshToken is required." });
    }
    const rotated = await rotateSession(refreshToken);
    res.json(rotated);
  } catch (err) {
    return res.status(401).json({ error: err.message || "Invalid refresh token." });
  }
});

app.use("/api", requireAuth);

app.use("/api", ingestDocRoute);
app.use("/api", askRoute);
app.use("/api", transcribeRoute);
app.use("/api", saveTranscriptRoute);

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});