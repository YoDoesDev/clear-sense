# AI & Development Log — Clear Sense

## 1. Project Overview
Clear Sense is an accessibility web application built around three core flows: **#read** (text/OCR input and saving notes), **Hear** (live captions, typed replies, and transcript saving), and **Ask** (grounded Q&A with source citations). The app is deployed in production on Render and backed by a Supabase vector database.

---

## 2. How AI Was Used
- **Planning the build flow:** Worked with AI to map out the implementation sequence and break features down into manageable steps.
- **Database tables & schemas:** AI planned and created the database tables and their schemas for storing documents, chunks, and vector embeddings.
- **RAG pipeline implementation:** AI provided the code to speed up building the RAG pipeline based on the human-designed flow.
- **Main server file & services:** Already knew how to build the main server file and services, and used AI to generate/draft them faster based on the exact requirements and behaviors we wanted.
- **Handler generation:** AI generated the handler files after considering what we wanted in each handler.
- **Code structure around user needs:** Shaped the file and component structure to keep the `#read`, `Hear`, and `Ask` flows intuitive for accessibility-focused users.
- **End-to-end test flows:** Used AI to draft plain-English test plans for automated QA (QACrow) covering layout, saving notes, caption/reply controls, grounded Q&A citations, and unrelated questions.
- **Documentation & code comments:** Used AI to add clear inline comments and documentation to keep the codebase easy to read and maintain.
- **Debugging & refactoring:** Used AI to help trace and fix UI state bugs, remove legacy keyword/vibration/flash alert logic from `hear.js`, and clean up redundant status text.

---

## 3. Done by Human (Core Ownership)
- **Repository & setup:** Created and managed the Git repository and project workspace.
- **Architecture & code structure planning:** Decided how to organize the application and what responsibilities each handler, service, and frontend view should have.
- **RAG flow design:** Designed and drove the RAG pipeline flow end to end (how saved notes/transcripts are retrieved, grounded, and cited when answering questions).
- **Server & service technical know-how:** Knew how the main server file and services should work and directed/reviewed the AI-accelerated drafts rather than relying on guesswork.
- **Dependency selection:** Chose the libraries, tools, and stack dependencies used in the project.
- **Database initialization:** Initialized and configured the Supabase vector database instance.
- **Deployment:** Configured environment variables, managed production settings, and deployed the live app on Render.
- **Review & hands-on verification:** Reviewed generated code, caught redundant UI elements (such as duplicate microphone-blocked messages), tested live captions manually in a mic-enabled browser, and verified automated test runs against production.

---

## 4. Key Bugs Found & Fixed
- **Conflicting microphone-blocked state (`hear.js`):** Automated QA flagged that when microphone permission was denied, the **Hear** view showed `"Microphone permission is blocked"` while still displaying `"Listening…"` and leaving the UI in an inconsistent state. We fixed this by clearing the active listening state and orb indicator, detaching stale speech-recognition callbacks on `stop()`, and resetting the button cleanly to `Start captions`.
- **Duplicate error messaging:** After adding the status message, it appeared both below the button and inside the main captions box. We removed the extra line under the button so the captions box serves as the single place for status updates.
- **Legacy alert cleanup:** Removed older keyword-detection, device-vibration, and screen-flash alert logic from `hear.js` to keep the interface simpler and avoid unused/broken references.

---

## 5. Known Limitations & Testing Notes
- **Browser microphone permissions:** Automated test browsers block microphone access by default, so automated runs could only verify the blocked-permission state (5 passed, 0 failed, 1 blocked). Live captioning and transcript recording were verified manually in a standard browser with microphone permission granted.
- **Browser compatibility:** Live speech recognition depends on browser support; unsupported browsers fall back to recording mode for server-side transcription.
- **Hardcoded initial caption language attribute:** The captions container initially uses `lang="hi"` in markup until a user selects a spoken language, which can be improved to match the default selected language on load.

---

## 6. Future Scope
- **Server-side transcription fallback:** Complete and enable the `/api/transcribe` backend flow so browsers without Web Speech API support can still transcribe recorded audio smoothly.
- **Dynamic default language tagging:** Automatically sync the captions container's `lang` attribute with the user's default selected language on initial render.
- **Cross-browser & device QA:** Test live captions, typed replies, and save flows across more mobile and desktop browsers (Chrome, Firefox, Safari, Android/iOS).
- **Offline & error-recovery polish:** Improve retry guidance and resilience for temporary network drops or slow API responses during live conversations.
