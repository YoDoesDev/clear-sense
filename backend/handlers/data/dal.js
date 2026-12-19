const { supabase } = require("../../middleware-and-services/database.js");
const { getSchema, validateRecord } = require("./schemas.js");

/**
 * Fetch a single record by primary key (defaults to `id`).
 */
async function get(tableName, id) {
  const schema = getSchema(tableName);
  const { data, error } = await supabase
    .from(schema.table)
    .select("*")
    .eq(schema.primaryKey, id)
    .single();

  if (error) throw new Error(`[DAL get ${tableName}] ${error.message}`);
  return data;
}

/**
 * Fetch multiple records with optional equality filters and ordering.
 * Example: list("documents", { source_type: "transcript" }, { orderBy: "created_at", ascending: false })
 */
async function list(
  tableName,
  filters = {},
  { orderBy = "created_at", ascending = false, limit = 50 } = {}
) {
  const schema = getSchema(tableName);
  let query = supabase.from(schema.table).select("*");

  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== null) {
      query = query.eq(key, value);
    }
  }

  if (orderBy) {
    query = query.order(orderBy, { ascending });
  }
  if (limit) {
    query = query.limit(limit);
  }

  const { data, error } = await query;
  if (error) throw new Error(`[DAL list ${tableName}] ${error.message}`);
  return data ?? [];
}

/**
 * Insert or update a record using the table schema.
 * - If `data.id` is provided, updates the existing row.
 * - Otherwise, inserts a new row.
 */
async function set(tableName, data) {
  const schema = getSchema(tableName);
  const pk = schema.primaryKey;
  const isUpdate = data[pk] !== undefined && data[pk] !== null;
  const cleaned = validateRecord(tableName, data, isUpdate);

  if (isUpdate) {
    const { data: updated, error } = await supabase
      .from(schema.table)
      .update(cleaned)
      .eq(pk, data[pk])
      .select()
      .single();

    if (error) throw new Error(`[DAL update ${tableName}] ${error.message}`);
    return updated;
  }

  const { data: inserted, error } = await supabase
    .from(schema.table)
    .insert(cleaned)
    .select()
    .single();

  if (error) throw new Error(`[DAL insert ${tableName}] ${error.message}`);
  return inserted;
}

/**
 * Bulk insert records (great for inserting multiple `chunks` at once).
 */
async function setMany(tableName, records) {
  if (!Array.isArray(records) || records.length === 0) return [];
  const schema = getSchema(tableName);
  const cleaned = records.map((r) => validateRecord(tableName, r, false));

  const { data, error } = await supabase
    .from(schema.table)
    .insert(cleaned)
    .select();

  if (error) throw new Error(`[DAL setMany ${tableName}] ${error.message}`);
  return data ?? [];
}

/**
 * Delete a record by primary key.
 */
async function del(tableName, id) {
  const schema = getSchema(tableName);
  const { error } = await supabase
    .from(schema.table)
    .delete()
    .eq(schema.primaryKey, id);

  if (error) throw new Error(`[DAL delete ${tableName}] ${error.message}`);
  return { deleted: true, id };
}

/**
 * Vector similarity search via `public.match_chunks` RPC.
 */
async function matchChunks({
  queryEmbedding,
  matchThreshold = 0.35,
  matchCount = 4,
  filterDocumentId = null,
  filterSourceType = null,
}) {
  const { data, error } = await supabase.rpc("match_chunks", {
    query_embedding: queryEmbedding,
    match_threshold: matchThreshold,
    match_count: matchCount,
    filter_document_id: filterDocumentId,
    filter_source_type: filterSourceType,
  });

  if (error) throw new Error(`[DAL matchChunks] ${error.message}`);
  return data ?? [];
}

module.exports = {
  getSchema,
  get,
  list,
  set,
  setMany,
  del,
  matchChunks,
};
