const { createClient } = require("@supabase/supabase-js");
const dotenv = require("dotenv");

dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  throw new Error(
    "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY / SUPABASE_ANON_KEY in environment variables."
  );
}

const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});

/**
 * Create a new row in `public.documents` scoped to a user.
 * @param {Object} params
 * @param {string} params.userId
 * @param {string} params.title
 * @param {'document' | 'image' | 'transcript'} params.sourceType
 * @param {string} [params.language='en-IN']
 * @param {string|null} [params.summary=null]
 * @param {Array} [params.actionItems=[]]
 * @param {string|null} [params.rawText=null]
 */
async function createDocument({
  userId,
  title,
  sourceType,
  language = "en-IN",
  summary = null,
  actionItems = [],
  rawText = null,
}) {
  if (!userId) throw new Error("createDocument failed: userId is required");

  const { data, error } = await supabase
    .from("documents")
    .insert({
      user_id: userId,
      title,
      source_type: sourceType,
      language,
      summary,
      action_items: actionItems,
      raw_text: rawText,
    })
    .select()
    .single();

  if (error) throw new Error(`createDocument failed: ${error.message}`);
  return data;
}

/**
 * Update summary and/or action_items on an existing document owned by userId.
 * @param {string} userId
 * @param {string} documentId
 * @param {Object} updates
 */
async function updateDocumentSummary(userId, documentId, { summary, actionItems }) {
  if (!userId) throw new Error("updateDocumentSummary failed: userId is required");

  const payload = {};
  if (summary !== undefined) payload.summary = summary;
  if (actionItems !== undefined) payload.action_items = actionItems;

  const { data, error } = await supabase
    .from("documents")
    .update(payload)
    .eq("id", documentId)
    .eq("user_id", userId)
    .select()
    .single();

  if (error) throw new Error(`updateDocumentSummary failed: ${error.message}`);
  return data;
}

/**
 * Insert chunk rows with embeddings into `public.chunks` scoped to a user.
 * @param {string} userId
 * @param {string} documentId
 * @param {Array<{ chunkIndex: number, content: string, embedding: number[] }>} chunks
 */
async function insertChunks(userId, documentId, chunks) {
  if (!userId) throw new Error("insertChunks failed: userId is required");
  if (!chunks?.length) return [];

  const rows = chunks.map((chunk, idx) => ({
    user_id: userId,
    document_id: documentId,
    chunk_index: chunk.chunkIndex ?? idx,
    content: chunk.content,
    embedding: chunk.embedding,
  }));

  const { data, error } = await supabase
    .from("chunks")
    .insert(rows)
    .select("id, document_id, chunk_index");

  if (error) throw new Error(`insertChunks failed: ${error.message}`);
  return data;
}

/**
 * Run `public.match_chunks` RPC for RAG retrieval scoped to a user.
 * @param {Object} params
 * @param {string} params.userId
 * @param {number[]} params.queryEmbedding
 * @param {number} [params.matchThreshold=0.35]
 * @param {number} [params.matchCount=4]
 * @param {string|null} [params.filterDocumentId=null]
 * @param {'document'|'image'|'transcript'|null} [params.filterSourceType=null]
 */
async function matchChunks({
  userId,
  queryEmbedding,
  matchThreshold = 0.35,
  matchCount = 4,
  filterDocumentId = null,
  filterSourceType = null,
}) {
  if (!userId) throw new Error("matchChunks failed: userId is required");

  const { data, error } = await supabase.rpc("match_chunks", {
    filter_user_id: userId,
    query_embedding: queryEmbedding,
    match_threshold: matchThreshold,
    match_count: matchCount,
    filter_document_id: filterDocumentId,
    filter_source_type: filterSourceType,
  });

  if (error) throw new Error(`matchChunks failed: ${error.message}`);
  return data ?? [];
}

/**
 * List recent documents or transcripts for a specific user.
 * @param {string} userId
 * @param {'document'|'image'|'transcript'|null} [sourceType=null]
 */
async function listDocuments(userId, sourceType = null) {
  if (!userId) throw new Error("listDocuments failed: userId is required");

  let query = supabase
    .from("documents")
    .select("id, title, source_type, language, summary, action_items, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (sourceType) {
    query = query.eq("source_type", sourceType);
  }

  const { data, error } = await query;
  if (error) throw new Error(`listDocuments failed: ${error.message}`);
  return data ?? [];
}

/**
 * Fetch a single document (including raw_text) by ID, scoped to userId.
 * @param {string} userId
 * @param {string} documentId
 */
async function getDocumentById(userId, documentId) {
  if (!userId) throw new Error("getDocumentById failed: userId is required");

  const { data, error } = await supabase
    .from("documents")
    .select("*")
    .eq("id", documentId)
    .eq("user_id", userId)
    .single();

  if (error) throw new Error(`getDocumentById failed: ${error.message}`);
  return data;
}

module.exports = {
  supabase,
  createDocument,
  updateDocumentSummary,
  insertChunks,
  matchChunks,
  listDocuments,
  getDocumentById,
};