const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const multer = require("multer");
const dotenv = require("dotenv");

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: "10mb" }));

// In-memory upload handler for images / audio blobs
const upload = multer({ storage: multer.memoryStorage() });

// Health check
app.get("/", (req, res) => {
  res.json({
    app: "SunoPadho / Setu",
    status: "ok",
    message: "Backend is running.",
  });
});

// Placeholder: Mode 1 — Ingest image or document
app.post("/api/ingest-doc", upload.single("file"), (req, res) => {
  res.json({
    status: "placeholder",
    message: "Document/image ingestion endpoint ready.",
    receivedFile: req.file ? req.file.originalname : null,
  });
});

// Placeholder: Mode 1 & Mode 2 — Shared RAG Q&A
app.post("/api/ask", (req, res) => {
  const { question, language = "hi-IN" } = req.body || {};

  res.json({
    status: "placeholder",
    language,
    question: question || null,
    speak: "यह एक प्लेसहोल्डर उत्तर है।",
    display_roman: "Yeh ek placeholder uttar hai.",
    display: "This is a placeholder answer.",
    sources: [],
  });
});

// Placeholder: Mode 2 — Fallback audio/video transcription
app.post("/api/transcribe", upload.single("audio"), (req, res) => {
  res.json({
    status: "placeholder",
    message: "Transcription endpoint ready.",
    receivedFile: req.file ? req.file.originalname : null,
    transcript: "",
  });
});

// Placeholder: Mode 2 — Save & summarize transcript
app.post("/api/save-transcript", (req, res) => {
  res.json({
    status: "placeholder",
    message: "Transcript save & summary endpoint ready.",
  });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
