const dal = require("./dal");
const { embedText } = require("./services/gemini");

/**
 * Splits text into overlapping word chunks so context isn't cut awkwardly.
 * @param {string} text
 * @param {number} chunkSizeWords
 * @param {number} overlapWords
 */
function chunkText(text, chunkSizeWords = 150, overlapWords = 30) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const chunks = [];
  let start = 0;

  while (start < words.length) {
    const end = start + chunkSizeWords;
    chunks.push(words.slice(start, end).join(" "));
    if (end >= words.length) break;
    start = end - overlapWords;
  }

  return chunks;
}

/**
 * Saves a document/transcript to `documents`, chunks it, embeds each chunk,
 * and bulk-inserts them into `chunks` via your DAL.
 */
async function ingest({
  title,
  sourceType = "document", // 'document' | 'image' | 'transcript'
  rawText,
  language = "en-IN",
  summary = null,
  actionItems = [],
}) {
  if (!title || !rawText?.trim()) {
    throw new Error("Both title and rawText are required for ingestion.");
  }

  // 1. Save parent row in `documents`
  const doc = await dal.set("documents", {
    title,
    source_type: sourceType,
    language,
    summary,
    action_items: actionItems,
    raw_text: rawText,
  });

  // 2. Chunk the text
  const textChunks = chunkText(rawText);

  // 3. Embed each chunk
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

  // 4. Bulk insert into `chunks`
  const savedChunks = await dal.setMany("chunks", chunkRecords);

  return {
    document: doc,
    chunkCount: savedChunks.length,
  };
}

module.exports = {
  chunkText,
  ingest,
};
