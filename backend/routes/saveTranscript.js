const express = require("express");
const dal = require("../handlers/data/dal");

const router = express.Router();

// Mode 2: Save a transcript to Supabase via DAL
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

    const savedDoc = await dal.set("documents", {
      title,
      source_type: "transcript",
      language,
      summary,
      action_items,
      raw_text: transcript,
    });

    res.status(201).json({
      status: "success",
      document: savedDoc,
    });
  } catch (err) {
    console.error("[POST /api/save-transcript]", err);
    res.status(500).json({ status: "error", message: err.message });
  }
});

// Bonus: Fetch all saved transcripts via DAL
router.get("/transcripts", async (req, res) => {
  try {
    const transcripts = await dal.list("documents", {
      source_type: "transcript",
    });

    res.json({
      status: "success",
      count: transcripts.length,
      transcripts,
    });
  } catch (err) {
    console.error("[GET /api/transcripts]", err);
    res.status(500).json({ status: "error", message: err.message });
  }
});

module.exports = router;
