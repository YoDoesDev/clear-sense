const express = require("express");

const router = express.Router();

// Mode 1 & Mode 2: Shared RAG Q&A across documents or past transcripts
router.post("/ask", async (req, res) => {
  try {
    const {
      question,
      language = "hi-IN",
      documentId = null,
      sourceType = null,
    } = req.body || {};

    res.json({
      status: "placeholder",
      route: "POST /api/ask",
      language,
      documentId,
      sourceType,
      question: question || null,
      speak: "यह एक प्लेसहोल्डर उत्तर है।",
      display_roman: "Yeh ek placeholder uttar hai.",
      display: "This is a placeholder answer.",
      sources: [],
    });
  } catch (err) {
    console.error("[/api/ask]", err);
    res.status(500).json({ status: "error", message: err.message });
  }
});

module.exports = router;
