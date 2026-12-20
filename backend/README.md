# Clear Sense Backend

Express service powering Clear Sense: document/OCR ingestion, saved-note storage, live-caption recording fallback, and grounded retrieval-augmented Q&A.

## Core Capabilities

* **Text and document ingestion (`Read` flow):** Accepts uploaded photos/PDFs or pasted text, extracts readable text, and stores documents plus 768-dimensional embedding chunks.
* **Speech and caption support (`Hear` flow):** Supports browser live captions and a recording fallback that can call `POST /api/transcribe`.
* **Grounded Q&A (`POST /api/ask`):** Answers questions against saved notes/chunks, returns native-script, romanized, and English text, and suppresses citations for no-information responses.

## Project Structure

```text
backend/
├── index.js                         # Express entry point and route registration
├── routes/                          # HTTP API route handlers
├── handlers/rag/                    # Text normalization, chunking, and ingestion
├── handlers/data/                   # Schema validation and database access
├── middleware-and-services/         # Gemini, Supabase, and request logging
├── data/prompt.js                   # Grounded answer prompt construction
└── package.json
```

## Setup & Local Development

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   ```bash
   cp .env.example .env
   ```
   Set the provider credentials and optional server settings:
   ```env
   PORT=3000
   GEMINI_API_KEY=...
   SUPABASE_URL=...
   SUPABASE_SERVICE_ROLE_KEY=...
   LOG_TOKEN=optional_bearer_token
   ```

3. **Run the server**
   ```bash
   npm run dev
   ```

## API Overview

### `POST /api/ask`
Answers a user question using saved notes/chunks.
* **Request body:** `{ "question": "...", "language": "hi-IN", "documentId": null, "sourceType": null }`
* **Response:** `{ "status", "language", "question", "speak", "display_roman", "display", "sources" }`

### `POST /api/transcribe` *(if used by `Hear`)*
Transcribes captured audio when browser live speech recognition is unavailable.
* **Request body:** Multipart form data containing `audio` and optional `language`.
* **Response:** Current implementation is a placeholder and must be connected to a transcription provider before use.

### Document and transcript endpoints
* `POST /api/ingest-doc` accepts multipart `file` or JSON `rawText`.
* `POST /api/save-transcript` accepts `title`, `transcript`, `language`, `summary`, and `action_items`.

## Demo & Reliability Notes

* **Grounding first:** Answers are scoped to saved context rather than guessing outside information, and ungrounded responses omit source citations.
* **Prototype scope:** Built for a fast, reliable hackathon demo without user accounts or heavy admin dashboards.