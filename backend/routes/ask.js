const express = require("express");
const dal = require("../handlers/data/dal");
const { ai, embedText, GENERATION_MODEL } = require("../middleware-and-services/gemini");
const { buildAskPrompt } = require("../data/prompt");

const router = express.Router();
// Citations below this cosine-similarity threshold are too weak to be useful.
const MIN_SOURCE_SIMILARITY = 0.45;

/**
 * Detect model-generated no-information answers so citations are withheld.
 */
function isNotFoundAnswer(parsed) {
  const combined = `${parsed.display || ""} ${parsed.speak || ""}`.toLowerCase();
  return (
    combined.includes("could not find") ||
    combined.includes("not found") ||
    combined.includes("no information in the saved notes") ||
    combined.includes("not in the saved notes")
  );
}

router.post("/ask", async (req, res) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({
        status: "error",
        message: "Unauthorized: missing user session.",
      });
    }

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

    const cleanQuestion = String(question).trim();

    // 1. Embed the user's question
    const queryEmbedding = await embedText(cleanQuestion);

    // 2. Retrieve matching chunks from Supabase via DAL, scoped to req.userId
    const matches = await dal.matchChunks({
      userId,
      queryEmbedding,
      matchThreshold: 0.3,
      matchCount: 4,
      filterDocumentId: documentId,
      filterSourceType: sourceType,
    });

    // 3. Build bilingual/script-aware RAG prompt
    const prompt = buildAskPrompt({
      question: cleanQuestion,
      language,
      matches,
    });

    // 4. Generate structured JSON response
    const completion = await ai.models.generateContent({
      model: GENERATION_MODEL,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      },
    });

    let parsed = {};
    try {
      parsed = JSON.parse(completion.text);
    } catch {
      parsed = {
        speak: completion.text || "",
        display_roman: "",
        display: completion.text || "",
      };
    }

    const notFound = isNotFoundAnswer(parsed);
    const filteredSources = notFound
      ? []
      : (matches || [])
          .filter((m) => typeof m.similarity !== "number" || m.similarity >= MIN_SOURCE_SIMILARITY)
          .map((m) => ({
            document_id: m.document_id,
            chunk_index: m.chunk_index,
            similarity: m.similarity,
            content: m.content,
          }));

    return res.json({
      status: "success",
      language,
      question: cleanQuestion,
      speak: parsed.speak ?? "",
      display_roman: parsed.display_roman ?? "",
      display: parsed.display ?? "",
      sources: filteredSources,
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