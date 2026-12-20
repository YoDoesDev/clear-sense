const SCRIPT_MAP = {
  "hi-IN": {
    languageName: "Hindi",
    scriptName: "Devanagari script",
  },
  "mr-IN": {
    languageName: "Marathi",
    scriptName: "Devanagari script",
  },
  "en-IN": {
    languageName: "English",
    scriptName: "Latin script",
  },
};

const NOT_FOUND_PHRASE = "I could not find that information in the saved notes.";

function getSpeakTarget(language = "hi-IN") {
  const mapped = SCRIPT_MAP[language];
  if (mapped) {
    return `${mapped.languageName} in ${mapped.scriptName}`;
  }
  return `the selected language (${language}) in its native script`;
}

function buildContextBlock(matches = []) {
  if (!Array.isArray(matches) || matches.length === 0) {
    return "No relevant context found.";
  }

  return matches
    .map((m, idx) => `[Source ${idx + 1}] ${m.content}`)
    .join("\n\n");
}

function buildAskPrompt({ question, language = "hi-IN", matches = [] }) {
  const speakTarget = getSpeakTarget(language);
  const context = buildContextBlock(matches);

  return `You are SunoPadho / Setu, a helpful bilingual accessibility assistant for people with visual or hearing impairments.
Answer the user's question using ONLY the context provided below.
If the answer is not clearly present in the context, set "display" to "${NOT_FOUND_PHRASE}" and keep "speak" and "display_roman" aligned with that exact "not found" meaning rather than guessing or bringing in outside knowledge.

Return ONLY valid JSON with these exact keys:
- "speak": natural answer written in ${speakTarget} so browser text-to-speech (Web Speech API) pronounces it accurately
- "display_roman": Hinglish (romanized Hindi) version of the answer for easy reading
- "display": clear English version of the answer

Context:
${context}

Question: ${question}`;
}

module.exports = {
  NOT_FOUND_PHRASE,
  getSpeakTarget,
  buildContextBlock,
  buildAskPrompt,
};