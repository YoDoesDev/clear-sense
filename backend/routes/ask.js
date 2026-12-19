const express = require("express");
const dal = require("../dal");
const { ai, embedText, GENERATION_MODEL } = require("../services/gemini");

const router = express.Router();

router.post("/ask", async (req, res) => {
  try {
    const {
      question,
      language = "hi-IN",
      documentId = null,
      sourceType = null,
    } = req.body || {};

    if (!question?.trim()) {
      return res.status(400).json({
        status: "error",
        message: "'question' is required.",
      });
    }

    // 1. Embed the user's question
    const queryEmbedding = await embedText(question);

    // 2. Retrieve top matching chunks via Supabase `match_chunks` RPC
    const matches = await dal.matchChunks({
      queryEmbedding,
      matchThreshold: 0.3,
      matchCount: 4,
      filterDocumentId: documentId,
      filterSourceType: sourceType,
    });

    // 3. Build context block
    const context = matches
      .map((m, idx) => `[Source ${idx + 1}] ${m.content}`)
      .join("\n\n");

    const prompt = `You are SunoPadho / Setu, a helpful accessibility assistant.
Answer the user's question using ONLY the context below. If the answer isn't in the context, say clearly that you couldn't find it in the saved notes.

Respond in valid JSON with these exact keys:
- "speak": natural answer in ${language === "hi-IN" ? "Hindi (Devanagari)" : "simple English"} suitable for text-to-speech
- "display_roman": Hinglish (romanized Hindi) version of the answer
- "display": clear English version of the answer

Context:
${context || "No relevant context found."}

Question: ${question}`;

    const completion = await ai.models.generateContent({
      model: GENERATION_MODEL,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      },
    });

    const parsed = JSON.parse(completion.text);

    res.json({
      status: "success",
      language,
      question,
      ...parsed,
      sources: matches.map((m) => ({
        document_id: m.document_id,
        chunk_index: m.chunk_index,
        similarity: m.similarity,
        content: m.content,
      })),
    });
  } catch (err) {
    console.error("[POST /api/ask]", err);
    res.status(500).json({ status: "error", message: err.message });
  }
});

module.exports = router;
