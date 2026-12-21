const { supabase } = require("../../middleware-and-services/database.js");
const { getSchema, validateRecord } = require("./schemas.js");

function assertUserId(userId, method) {
  if (!userId) {
    throw new Error(`[DAL ${method}] userId is required.`);
  }
}

/**
 * Fetch a single record by primary key (defaults to `id`), scoped to `userId`.
 */
async function get(tableName, id, userId) {
  assertUserId(userId, `get ${tableName}`);
  const schema = getSchema(tableName);
  const { data, error } = await supabase
    .from(schema.table)
    .select("*")
    .eq(schema.primaryKey, id)
    .eq("user_id", userId)
    .single();

  if (error) throw new Error(`[DAL get ${tableName}] ${error.message}`);
  return data;
}

/**
 * Fetch multiple records with optional equality filters and ordering, scoped to `userId`.
 * Example: list("documents", { source_type: "transcript" }, { orderBy: "created_at", ascending: false }, userId)
 */
async function list(
  tableName,
  filters = {},
  { orderBy = "created_at", ascending = false, limit = 50 } = {},
  userId
) {
  assertUserId(userId, `list ${tableName}`);
  const schema = getSchema(tableName);
  let query = supabase
    .from(schema.table)
    .select("*")
    .eq("user_id", userId);

  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== null && key !== "user_id") {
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
 * Insert or update a record using the table schema, scoped to `userId`.
 * - If `data.id` is provided, updates the existing row owned by `userId`.
 * - Otherwise, inserts a new row with `user_id: userId`.
 */
async function set(tableName, data, userId) {
  assertUserId(userId, `set ${tableName}`);
  const schema = getSchema(tableName);
  const pk = schema.primaryKey;
  const isUpdate = data[pk] !== undefined && data[pk] !== null;
  const recordWithUser = { ...data, user_id: userId };
  const cleaned = validateRecord(tableName, recordWithUser, isUpdate);
  cleaned.user_id = userId;

  if (isUpdate) {
    const { data: updated, error } = await supabase
      .from(schema.table)
      .update(cleaned)
      .eq(pk, data[pk])
      .eq("user_id", userId)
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
 * Bulk insert records (great for inserting multiple `chunks` at once), scoped to `userId`.
 */
async function setMany(tableName, records, userId) {
  assertUserId(userId, `setMany ${tableName}`);
  if (!Array.isArray(records) || records.length === 0) return [];
  const schema = getSchema(tableName);
  const cleaned = records.map((r) => {
    const row = validateRecord(tableName, { ...r, user_id: userId }, false);
    row.user_id = userId;
    return row;
  });

  const { data, error } = await supabase
    .from(schema.table)
    .insert(cleaned)
    .select();

  if (error) throw new Error(`[DAL setMany ${tableName}] ${error.message}`);
  return data ?? [];
}

/**
 * Delete a record by primary key, scoped to `userId`.
 */
async function del(tableName, id, userId) {
  assertUserId(userId, `del ${tableName}`);
  const schema = getSchema(tableName);
  const { error } = await supabase
    .from(schema.table)
    .delete()
    .eq(schema.primaryKey, id)
    .eq("user_id", userId);

  if (error) throw new Error(`[DAL delete ${tableName}] ${error.message}`);
  return { deleted: true, id };
}

/**
 * Vector similarity search via `public.match_chunks` RPC, scoped to `userId`.
 */
async function matchChunks({
  userId,
  queryEmbedding,
  matchThreshold = 0.35,
  matchCount = 4,
  filterDocumentId = null,
  filterSourceType = null,
}) {
  assertUserId(userId, "matchChunks");
  const { data, error } = await supabase.rpc("match_chunks", {
    filter_user_id: userId,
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