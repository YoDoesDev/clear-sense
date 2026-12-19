const express = require("express");

const router = express.Router();

// Mode 2: Save transcript via ingest() + generate summary & action items
router.post("/save-transcript", async (req, res) => {
  try {
    const { title, transcript, language = "hi-IN" } = req.body || {};

    res.json({
      status: "placeholder",
      route: "POST /api/save-transcript",
      message: "Transcript save & summary endpoint ready.",
      title: title || null,
      language,
      hasTranscript: Boolean(transcript),
      summary: "",
      action_items: [],
    });
  } catch (err) {
    console.error("[/api/save-transcript]", err);
    res.status(500).json({ status: "error", message: err.message });
  }
});

module.exports = router;
