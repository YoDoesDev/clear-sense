const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const dotenv = require("dotenv");

// Feature modules are kept separate so API concerns remain independent from
// database and AI-provider implementations.
const ingestDocRoute = require("./routes/ingestDoc");
const askRoute = require("./routes/ask");
const transcribeRoute = require("./routes/transcribe");
const saveTranscriptRoute = require("./routes/saveTranscript");

const { requestLogger, logsEndpoint } = require("./middleware-and-services/logger");

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use(requestLogger);

// The logs endpoint is optionally protected by LOG_TOKEN.
app.get("/logs", logsEndpoint);

// Health check stays right here in index.js
app.get("/", (req, res) => {
  res.json({
    app: "SunoPadho / Setu",
    status: "ok",
    message: "Backend is running.",
  });
});

// Mount feature routes under /api
app.use("/api", ingestDocRoute);
app.use("/api", askRoute);
app.use("/api", transcribeRoute);
app.use("/api", saveTranscriptRoute);

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
