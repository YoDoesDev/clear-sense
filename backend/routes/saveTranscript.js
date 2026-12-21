const express = require("express");
const { ingest } = require("../handlers/rag/ingest");

const router = express.Router();

router.post("/save-transcript", async (req, res) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({
        status: "error",
        message: "Unauthorized: missing user session.",
      });
    }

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
      userId,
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