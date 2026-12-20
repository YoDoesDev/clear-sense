const express = require("express");
const multer = require("multer");
const { ai, GENERATION_MODEL } = require("../middleware-and-services/gemini");
const { ingest } = require("../handlers/rag/ingest");

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 12 * 1024 * 1024 }, // 12 MB
});

async function extractTextFromFile(buffer, mimeType) {
  const response = await ai.models.generateContent({
    model: GENERATION_MODEL,
    contents: [
      {
        inlineData: {
          data: buffer.toString("base64"),
          mimeType,
        },
      },
      "Transcribe every line and number from this image literally. Use [unclear] for any word or character whose strokes are ambiguous or not clearly legible.",
    ],
    config: {
      temperature: 0,
      systemInstruction:
        "You are a literal handwriting transcriber. Never guess, infer, or substitute words based on context or memory. If any part of a word, name, item, or number is unclear or ambiguous in the image, output [unclear] for that part. Preserve line breaks and numbers as written, and return only the transcription.",
    },
  });

  return (response.text || "").trim();
}

router.post("/ingest-doc", upload.single("file"), async (req, res) => {
  try {
    const { title, language = "en-IN", rawText } = req.body || {};
    let extractedText = rawText ? String(rawText).trim() : "";
    let sourceType = "document";

    if (req.file) {
      const isImage = req.file.mimetype.startsWith("image/");
      const isPdf = req.file.mimetype === "application/pdf";

      if (!isImage && !isPdf) {
        return res.status(400).json({
          status: "error",
          message: "Only image or PDF files are supported.",
        });
      }

      sourceType = isPdf ? "document" : "image";
      extractedText = await extractTextFromFile(req.file.buffer, req.file.mimetype);
    }

    if (!extractedText) {
      return res.status(400).json({
        status: "error",
        message: "Provide an image/PDF file or non-empty 'rawText'.",
      });
    }

    const docTitle =
      (title && String(title).trim()) ||
      (req.file && req.file.originalname) ||
      "Scanned Document";

    const result = await ingest({
      title: docTitle,
      sourceType,
      rawText: extractedText,
      language,
    });

    return res.status(201).json({
      status: "success",
      sourceType,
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
