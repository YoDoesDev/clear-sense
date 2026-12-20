const express = require("express");
const multer = require("multer");

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });

// Current fallback contract; replace the placeholder with a provider
// implementation (Gemini or another speech-to-text service) when deployed.
router.post("/transcribe", upload.single("audio"), async (req, res) => {
  try {
    res.json({
      status: "placeholder",
      route: "POST /api/transcribe",
      message: "Transcription endpoint ready.",
      receivedFile: req.file ? req.file.originalname : null,
      language: req.body?.language || "hi-IN",
      transcript: "",
    });
  } catch (err) {
    console.error("[/api/transcribe]", err);
    res.status(500).json({ status: "error", message: err.message });
  }
});

module.exports = router;
