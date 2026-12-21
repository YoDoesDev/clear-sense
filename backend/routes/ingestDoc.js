const express = require("express");
const multer = require("multer");
const { ai, GENERATION_MODEL } = require("../middleware-and-services/gemini");
const { ingest } = require("../handlers/rag/ingest");

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 12 * 1024 * 1024 },
});

/**
 * Use Gemini multimodal OCR with a conservative transcription prompt.
 * Ambiguous handwriting is marked instead of guessed.
 */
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
      "Transcribe each line literally. Only write a word if every stroke/character is unmistakably clear; if any character or word is messy, looped, or ambiguous, write [unclear] instead of a similar-looking word.",
    ],
    config: {
      temperature: 0,
      systemInstruction:
        "Strict OCR transcriber. Never infer or snap messy handwriting to common words (such as grocery or household items). If strokes are ambiguous or distorted, replace the uncertain word with [unclear]. Keep numbers and line order as seen. Output plain text only.",
    },
  });

  const rawText = (response.text || "").trim();
  const unclearCount = (rawText.match(/\[unclear\]/gi) || []).length;

  // Optional: only trigger if there are MANY unclear spots (e.g. 5+), otherwise keep rawText
  if (unclearCount >= 5) {
    return "the document is unclear";
  }

  return rawText;
}

router.post("/ingest-doc", upload.single("file"), async (req, res) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({
        status: "error",
        message: "Unauthorized: missing user session.",
      });
    }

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
      userId,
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