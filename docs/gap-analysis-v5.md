# Gap Analysis (v5 Build Spec)

*Note: This file was last verified against the actual repo state on 2026-09-20 — this is a point-in-time correction, not a guarantee it will stay accurate.*

| Module | Status | Notes / Real Files |
|---|---|---|
| A — Ingestion | Partially built | parsers/ (PDF, image), inngest/index.ts (processSource), and R2 upload in evidence.controller.ts exist. CSV parsing for CDR and bank-statements is now implemented (via import-folder-dataset.ts and Agentic CSV upload). Social-media parsers, zero-trust gateway, and OCR pipeline via Tesseract are missing. |
| B — NER/RE | Built | A Python ner-service exists (`ner-service/main.py`) utilizing spaCy, `langdetect`, and `ai4bharat/IndicNER` for robust multilingual extraction across English, Hindi, Gujarati, and Marathi. |
| C — Entity Resolution & Graph | Partially built | Schema tables exist. A human-in-the-loop write-proposal system (`graph-write-executor.service.ts`) executes controlled graph mutations (e.g., `LinkPersonToPerson`) via fixed templates. Automated fuzzy matching is still missing. |
| D — Graph Analytics | Not started | No graph/ or analytics folder exists in server/src. |
| E — Dashboard | Partially built | client/ has dashboard-view.tsx, file-uploader.tsx, and categorized-file-list.tsx for basic upload UI. An Agent Chat UI (`client/features/agent-chat`) is built, featuring pending proposal approval controls. Network view is still missing. |
| F — Security & Governance | Partially built | require-auth.middleware.ts, error-handler.middleware.ts, and Better Auth in lib/auth.ts are wired up. Centralized strict configuration is handled via `server/src/env.ts`. Graceful shutdown handles SIGTERM. Zero-trust gateway, PII redaction, insider-threat detection, and field-level encryption are missing. |
| G — Face Recognition | Built | A full pipeline is implemented (face-recognition-service, face-processing.service.ts, face-match.service.ts, face-identity-resolution.service.ts) using a Pinecone face index and FaceEmbedding table writes (see docs/identity-resolution-model.md for the resolution logic). |
| H — Geospatial | Not started | CrimeZoneScore table exists in schema, but there is no H3 indexing or zone-risk service. |
| I - Hash-Chain | Built | A ledger-service/ directory exists with verifiable evidence-anchoring and warrant-logging natively wired into the Inngest pipeline (see inngest/index.ts's anchor-ledger step). The service dynamically reads config via env validation. |
| J - Testing | Partially Built | Offline test isolation via `setup.ts` intercepting `globalThis.fetch`. Full mock coverage for OpenAI and mem0ai external SDKs. All endpoints require strict mocked auth data. |
