# Clear Sense

An accessibility-focused web application built to help users read, hear, and ask questions about the world around them—deployed on **Render** with a **Supabase** vector database backend.

---

## Core Flows

- **`Read`** — Save and manage readable text/notes so important information is easy to access and reference later.
- **`Hear`** — Live microphone captions, large-text typed replies (`Type to reply`) for two-way communication, quick phrases, and transcript saving.
- **`Ask`** — Grounded Q&A over saved notes and conversation transcripts with source citations, declining unrelated questions rather than fabricating answers.

---

## Architecture Overview

- **Frontend:** Client-side web app handling `Read`, `Hear` (Web Speech API live captions with recording fallback), and `Ask` views.
- **Backend:** Main server, services, and API handlers deployed on Render, powering transcript/note saving and a RAG pipeline over stored document chunks.
- **Database:** Supabase vector database storing documents, chunks, and embeddings for retrieval-augmented Q&A.

---

## Repository Structure

```text
├── frontend/          # Client app (Read, Hear, Ask) — see frontend/README.md
├── backend/           # Server, services, handlers, RAG pipeline — see backend/README.md
├── AI_AND_DEV_LOG.md  # AI and human development log
└── README.md          # You are here
```

## Local setup

The frontend is a dependency-free browser app; the backend requires Node.js 20 or newer.

```bash
cd backend
npm install
cp .env.example .env
npm run dev
```

In another terminal:

```bash
cd frontend
npm start
```
