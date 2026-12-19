const express = require("express");
const dal = require("../handlers/data/dal");
const { ingest } = require("../handlers/rag/ingest");

const router = express.Router();

router.post("/save-transcript", async (req, res) => {
  try {
    const {
      title,
      transcript,
      language = "hi-IN",
      summary = null,
      action_items = [],
    } = req.body || {};

    if (!title || !transcript) {
      return res.status(400).json({
        status: "error",
        message: "Both 'title' and 'transcript' are required.",
      });
    }

    const result = await ingest({
      title,
      sourceType: "transcript",
      rawText: transcript,
      language,
      summary,
      actionItems: action_items,
    });

    res.status(201).json({
      status: "success",
      document: result.document,
      chunkCount: result.chunkCount,
    });
  } catch (err) {
    console.error("[POST /api/save-transcript]", err);
    res.status(500).json({ status: "error", message: err.message });
  }
});

module.exports = router;
