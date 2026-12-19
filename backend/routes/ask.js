const express = require("express");
const dal = require("../handlers/data/dal");
const { ai, embedText, GENERATION_MODEL } = require("../middleware-and-services/gemini");
const { buildAskPrompt } = require("../data/prompt");

const router = express.Router();

router.post("/ask", async (req, res) => {
  try {
    const {
      question,
      language = "hi-IN",
      documentId = null,
      sourceType = null,
    } = req.body || {};

    if (!question || !String(question).trim()) {
      return res.status(400).json({
        status: "error",
        message: "'question' is required.",
      });
    }

    const queryEmbedding = await embedText(question.trim());

    const matches = await dal.matchChunks({
      queryEmbedding,
      matchThreshold: 0.3,
      matchCount: 4,
      filterDocumentId: documentId,
      filterSourceType: sourceType,
    });

    const prompt = buildAskPrompt({
      question: question.trim(),
      language,
      matches,
    });

    const completion = await ai.models.generateContent({
      model: GENERATION_MODEL,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      },
    });

    const parsed = JSON.parse(completion.text);

    return res.json({
      status: "success",
      language,
      question: question.trim(),
      speak: parsed.speak ?? "",
      display_roman: parsed.display_roman ?? "",
      display: parsed.display ?? "",
      sources: matches.map((m) => ({
        document_id: m.document_id,
        chunk_index: m.chunk_index,
        similarity: m.similarity,
        content: m.content,
      })),
    });
  } catch (err) {
    console.error("[POST /api/ask]", err);
    return res.status(500).json({
      status: "error",
      message: err.message,
    });
  }
});

module.exports = router;
