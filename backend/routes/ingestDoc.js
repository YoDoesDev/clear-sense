const express = require("express");
const multer = require("multer");
const { ai, GENERATION_MODEL } = require("../middleware-and-services/gemini");
const { ingest } = require("../handlers/rag/ingest");

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 }, // 8 MB
});

async function extractTextFromImage(buffer, mimeType) {
  const response = await ai.models.generateContent({
    model: GENERATION_MODEL,
    contents: [
      {
        inlineData: {
          data: buffer.toString("base64"),
          mimeType,
        },
      },
      "Extract all visible text from this image accurately. Return only the extracted text with no commentary.",
    ],
  });

  return (response.text || "").trim();
}

router.post("/ingest-doc", upload.single("file"), async (req, res) => {
  try {
    const { title, language = "en-IN", rawText } = req.body || {};
    let extractedText = rawText ? String(rawText).trim() : "";

    if (req.file) {
      if (!req.file.mimetype.startsWith("image/")) {
        return res.status(400).json({
          status: "error",
          message: "Currently only image files are supported for OCR.",
        });
      }
      extractedText = await extractTextFromImage(req.file.buffer, req.file.mimetype);
    }

    if (!extractedText) {
      return res.status(400).json({
        status: "error",
        message: "Provide an image file or non-empty 'rawText'.",
      });
    }

    const docTitle =
      (title && String(title).trim()) ||
      (req.file && req.file.originalname) ||
      "Scanned Note";

    const result = await ingest({
      title: docTitle,
      sourceType: req.file ? "image" : "document",
      rawText: extractedText,
      language,
    });

    return res.status(201).json({
      status: "success",
      extractedText,
      ...result,
    });
  } catch (err) {
    console.error("[POST /api/ingest-doc]", err);
    return res.status(500).json({
      status: "error",
      message: err.message,
    });
  }
});

module.exports = router;
