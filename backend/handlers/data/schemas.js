const SCHEMAS = {
  documents: {
    table: "documents",
    primaryKey: "id",
    fields: {
      id: { type: "string", generated: true },
      user_id: { type: "string", required: true },
      title: { type: "string", required: true },
      source_type: {
        type: "string",
        required: true,
        enum: ["document", "image", "transcript"],
      },
      language: { type: "string", default: "en-IN" },
      summary: { type: "string", default: null },
      action_items: { type: "array", default: [] },
      raw_text: { type: "string", default: null },
      created_at: { type: "string", generated: true },
    },
  },

  chunks: {
    table: "chunks",
    primaryKey: "id",
    fields: {
      id: { type: "string", generated: true },
      user_id: { type: "string", required: true },
      document_id: { type: "string", required: true },
      chunk_index: { type: "number", required: true },
      content: { type: "string", required: true },
      embedding: { type: "array", required: true }, // vector(768)
      created_at: { type: "string", generated: true },
    },
  },
};

function getSchema(tableName) {
  const schema = SCHEMAS[tableName];
  if (!schema) {
    throw new Error(
      `Unknown table schema "${tableName}". Available: ${Object.keys(SCHEMAS).join(", ")}`
    );
  }
  return schema;
}

/**
 * Validates and applies defaults to a payload based on table schema.
 * @param {string} tableName
 * @param {Object} data
 * @param {boolean} isUpdate - When true, skips required/default checks for missing fields.
 */
function validateRecord(tableName, data, isUpdate = false) {
  const schema = getSchema(tableName);
  const cleaned = {};

  for (const [key, rules] of Object.entries(schema.fields)) {
    if (rules.generated) continue;

    const hasValue = data[key] !== undefined;

    if (!hasValue) {
      if (!isUpdate) {
        if (rules.required) {
          throw new Error(`[${tableName}] Missing required field: "${key}"`);
        }
        if ("default" in rules) {
          cleaned[key] = rules.default;
        }
      }
      continue;
    }

    const value = data[key];

    if (value !== null) {
      if (rules.type === "array" && !Array.isArray(value)) {
        throw new Error(`[${tableName}] Field "${key}" must be an array`);
      } else if (rules.type !== "array" && typeof value !== rules.type) {
        throw new Error(
          `[${tableName}] Field "${key}" must be of type ${rules.type}`
        );
      }

      if (rules.enum && !rules.enum.includes(value)) {
        throw new Error(
          `[${tableName}] Field "${key}" must be one of: ${rules.enum.join(", ")}`
        );
      }
    } else if (rules.required) {
      throw new Error(`[${tableName}] Required field "${key}" cannot be null`);
    }

    cleaned[key] = value;
  }

  return cleaned;
}

module.exports = {
  SCHEMAS,
  getSchema,
  validateRecord,
};