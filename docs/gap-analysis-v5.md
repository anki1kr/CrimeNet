# Gap Analysis (v5 Build Spec)

*Note: This file was last verified against the actual repo state on 2026-09-14 — this is a point-in-time correction, not a guarantee it will stay accurate.*

| Module | Status | Notes / Real Files |
|---|---|---|
| A — Ingestion | Partially built | parsers/ (PDF, image), inngest/index.ts (processSource), and R2 upload in evidence.controller.ts exist, but CDR, bank-statement, social-media parsers, zero-trust gateway, and OCR pipeline via Tesseract are missing. |
| B — NER/RE | Not started | No nlp/ directory or NER client exists in server/src. |
| C — Entity Resolution & Graph | Not started | Schema tables exist (EntityResolutionCandidate, Person, etc.) but no Neo4j client or fuzzy matching code is present. |
| D — Graph Analytics | Not started | No graph/ or analytics folder exists in server/src. |
| E — Dashboard | Partially built | client/ has dashboard-view.tsx, file-uploader.tsx, and categorized-file-list.tsx for basic upload UI, but no reagraph/network view or NL query exists. |
| F — Security & Governance | Partially built | require-auth.middleware.ts, error-handler.middleware.ts, and Better Auth in lib/auth.ts are wired up, but zero-trust gateway, PII redaction, insider-threat detection, and field-level encryption are missing. |
| G — Face Recognition | Built | A full pipeline is implemented (face-recognition-service, face-processing.service.ts, face-match.service.ts, face-identity-resolution.service.ts) using a Pinecone face index and FaceEmbedding table writes (see docs/identity-resolution-model.md for the resolution logic). |
| H — Geospatial | Not started | CrimeZoneScore table exists in schema, but there is no H3 indexing or zone-risk service. |
| I — Blockchain | Built | A ledger-service/ directory exists with evidence-anchoring natively wired into the Inngest pipeline (see inngest/index.ts's anchor-ledger step). |
