# Clear Sense — Frontend

Zero-build web app (HTML/CSS/ES modules). Neomorphic surfaces + liquid-glass panels; the "sense orb" is the brand mark and glows while the app listens or speaks. Bright theme only. The backend is untouched.

## Run
1. Backend: `cd backend && npm install && npm start` (port 3000, needs `.env`)
2. Frontend: `cd frontend && npm start` (or `python3 -m http.server 5173`) → http://localhost:5173
3. Different backend address? ⚙ Settings → Backend address.
Use Chrome/Edge for live captions and voice input.

## Structure
- `app.js` — small ES-module entry point
- `modules/core/` — DOM, storage, API, and formatting helpers
- `modules/components/` — icons, navigation, page header, settings, and shared UI
- `modules/services/` — speech synthesis and browser speech recognition
- `modules/pages/` — Home, Listen, Caption, Ask, and Library renderers
- `modules/router.js` — hash routing and page cleanup

## Two UI states (chosen on Home, switch any time in Settings)
- **Mode 1 · Listen (blind / low vision, text → voice, amber):** Read (`POST /api/ingest-doc`) → read aloud; Ask (`POST /api/ask`) with voice input; spoken page guidance; shortcuts M (mic), L (listen), S (stop).
- **Mode 2 · Caption (deaf / hard of hearing, voice → text, teal):** live captions (browser speech API), resizable captions, type-to-reply big-text panel with quick phrases, sound-word alert (flash + vibrate), save transcript (`POST /api/save-transcript`), download .txt.
- Shared: Library (kept in the browser — backend has no list endpoint), Settings.

## Hooks for the backend team
- Server voice-to-text fallback: the Hear page records audio and calls `POST /api/transcribe` (multipart `audio`, `language`) when the browser has no speech recognition; it expects `{ transcript }`.
- Summary / action items are sent to `/api/save-transcript` when typed; auto-generation needs a backend route.
- Ideas to wire later: list/delete documents, library sync across devices, saved quick phrases.
