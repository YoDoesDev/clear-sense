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
      [
        "Extract ONLY the text visibly written in this image or document.",
        "Do NOT guess, assume, auto-complete, or invent words, names, items, or numbers that are not clearly legible.",
        "If a word, character, or number is blurry, faint, or ambiguous, mark it as [unclear] instead of guessing.",
        "Preserve lines, headings, dates, lists, and numbers in order without summarizing or adding commentary.",
        "Return only the extracted text.",
      ].join(" "),
    ],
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
