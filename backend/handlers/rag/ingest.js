const dal = require("../../handlers/data/dal");
const { embedText } = require("../../middleware-and-services/gemini");

/** Collapse whitespace before chunking and storing source text. */
function normalizeText(text = "") {
  return String(text).replace(/\s+/g, " ").trim();
}

function chunkText(text, chunkSizeWords = 150, overlapWords = 30) {
  const normalized = normalizeText(text);
  if (!normalized) return [];

  const words = normalized.split(" ");
  const chunks = [];
  let start = 0;

  while (start < words.length) {
    const end = start + chunkSizeWords;
    chunks.push(words.slice(start, end).join(" "));
    if (end >= words.length) break;
    start = Math.max(0, end - overlapWords);
  }

  return chunks;
}

/**
 * Persist a source document and its overlapping text chunks scoped to `userId`.
 * Each chunk is embedded independently so vector retrieval can return precise
 * excerpts instead of the entire source document.
 */
async function ingest({
  userId,
  title,
  sourceType = "document", // 'document' | 'image' | 'transcript'
  rawText,
  language = "en-IN",
  summary = null,
  actionItems = [],
}) {
  if (!userId) {
    throw new Error("userId is required for ingestion.");
  }

  const cleanedText = normalizeText(rawText);
  if (!title || !cleanedText) {
    throw new Error("Both title and non-empty rawText are required for ingestion.");
  }

  const doc = await dal.set(
    "documents",
    {
      title,
      source_type: sourceType,
      language,
      summary,
      action_items: actionItems,
      raw_text: cleanedText,
    },
    userId
  );

  const textChunks = chunkText(cleanedText);
  const chunkRecords = [];

  for (let i = 0; i < textChunks.length; i++) {
    const content = textChunks[i];
    const embedding = await embedText(content);
    chunkRecords.push({
      document_id: doc.id,
      chunk_index: i,
      content,
      embedding,
    });
  }

  const savedChunks = await dal.setMany("chunks", chunkRecords, userId);

  return {
    document: doc,
    chunkCount: savedChunks.length,
  };
}

module.exports = {
  normalizeText,
  chunkText,
  ingest,
};