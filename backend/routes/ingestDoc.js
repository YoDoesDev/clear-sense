const express = require("express");
const multer = require("multer");

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });

// Mode 1: Upload or capture image/document -> OCR -> ingest()
router.post("/ingest-doc", upload.single("file"), async (req, res) => {
  try {
    res.json({
      status: "placeholder",
      route: "POST /api/ingest-doc",
      message: "Document/image ingestion endpoint ready.",
      receivedFile: req.file ? req.file.originalname : null,
      title: req.body?.title || null,
    });
  } catch (err) {
    console.error("[/api/ingest-doc]", err);
    res.status(500).json({ status: "error", message: err.message });
  }
});

module.exports = router;
