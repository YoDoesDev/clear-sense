const { GoogleGenAI } = require("@google/genai");
const dotenv = require("dotenv");

dotenv.config();

if (!process.env.GEMINI_API_KEY) {
  throw new Error("Missing GEMINI_API_KEY in environment variables.");
}

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// Match this to your vector() dimension in Supabase (default: 768)
const EMBEDDING_MODEL = "gemini-embedding-2";
const GENERATION_MODEL = "gemini-2.5-flash";

/**
 * Generate a vector embedding for a piece of text.
 * @param {string} text
 * @returns {Promise<number[]>}
 */
async function embedText(text) {
  const response = await ai.models.embedContent({
    model: EMBEDDING_MODEL,
    contents: text,
  });

  // Handles both single embedding and embeddings array shapes
  const values =
    response.embedding?.values || response.embeddings?.[0]?.values;

  if (!values) {
    throw new Error("Failed to extract embedding vector from Gemini response.");
  }

  return values;
}

module.exports = {
  ai,
  embedText,
  GENERATION_MODEL,
};
