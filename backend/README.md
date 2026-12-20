# AccessBridge Backend

Backend service powering the **AccessBridge** accessibility prototype—supporting document/OCR text extraction, speech transcription fallback, saved-note storage, and grounded retrieval-augmented Q&A.

## Core Capabilities

* **Text & Document Ingestion (`#read` flow):** Accepts uploaded photos/PDFs or pasted text, extracts readable text, saves searchable items/chunks, and supports read-aloud (`Listen` / `Stop`) workflows.
* **Speech & Caption Support (`Hear` flow):** Supports live client-side captioning flows and provides a transcription endpoint fallback when live browser speech recognition is unavailable.
* **Grounded Q&A (`POST /api/ask`):** Answers questions against saved notes/chunks, returns bilingual/formatted display output, and includes source citations only when grounded in matched context (suppressing citations when no relevant information is found).

## Project Structure

```text
backend/
├── server.js # App entry point, middleware, and route registration (or main.py / app.py)
├── routes/ # API route handlers (/api/ask, /api/transcribe, upload/save endpoints)
├── services/ # OCR, speech-to-text, chunk matching, and LLM/RAG helpers
└── .env.example # Required environment variable template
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
   Set your API keys, port, and any retrieval/similarity thresholds (such as minimum source similarity):
   ```env
   PORT=3001
   # Add your AI / OCR / speech provider keys and matching thresholds here
   ```

3. **Run the server**
   ```bash
   npm run dev
   ```

## API Overview

> Update the paths and payload fields below to match your exact route definitions.

### `POST /api/ask`
Answers a user question using saved notes/chunks.
* **Request body:** `{ "question": "..." }` *(include session/note filters if your backend uses them)*
* **Behavior:** Matches saved chunks, generates an answer grounded in those chunks, and returns `sources` only when grounded matches exist (returning empty/no citations when nothing relevant is found).

### `POST /api/transcribe` *(if used by `Hear`)*
Transcribes captured audio when browser live speech recognition is unavailable.
* **Request body:** Audio payload / multipart form data.
* **Response:** Transcript text for display in the UI.

### Document / Note Endpoints
* Document upload / OCR / text-save routes used by the `#read` flow to extract and store searchable text.

## Demo & Reliability Notes

* **Grounding first:** Answers are scoped to saved context rather than guessing outside information, and ungrounded responses omit source citations.
* **Prototype scope:** Built for a fast, reliable hackathon demo without user accounts or heavy admin dashboards.