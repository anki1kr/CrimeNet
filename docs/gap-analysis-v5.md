# Gap Analysis (v5 Build Spec)

| Module | Status | Notes / Real Files |
|---|---|---|
| A — Ingestion | Partially built | parsers/ (PDF, image), inngest/index.ts (processSource), and R2 upload in evidence.controller.ts exist, but CDR, bank-statement, social-media parsers, zero-trust gateway, and OCR pipeline via Tesseract are missing. |
| B — NER/RE | Not started | No 
lp/ directory or NER client exists in server/src. |
| C — Entity Resolution & Graph | Not started | Schema tables exist (EntityResolutionCandidate, Person, etc.) but no Neo4j client or fuzzy matching code is present. |
| D — Graph Analytics | Not started | No graph/ or analytics folder exists in server/src. |
| E — Dashboard | Partially built | client/ has dashboard-view.tsx, ile-uploader.tsx, and categorized-file-list.tsx for basic upload UI, but no reagraph/network view or NL query exists. |
| F — Security & Governance | Partially built | equire-auth.middleware.ts, error-handler.middleware.ts, and Better Auth in lib/auth.ts are wired up, but zero-trust gateway, PII redaction, insider-threat detection, and field-level encryption are missing. |
| G — Face Recognition | Not started | Image parser detects face presence via GPT-4o-mini, but there is no Module G face-embedding pipeline, no Pinecone writes, and no FaceEmbedding table writes. |
| H — Geospatial | Not started | CrimeZoneScore table exists in schema, but there is no H3 indexing or zone-risk service. |
| I — Blockchain | Not started | LedgerAnchor and WarrantAccess exist in schema, but there is no ledger-service or Fabric/chaincode code. |
