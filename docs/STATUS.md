# Status

This document reflects the actual implemented state of the repository modules.

| Module | Status | Notes |
|---|---|---|
| A — Ingestion | Partially built | parsers/ (PDF, image), inngest/index.ts (processSource), and R2 upload exist. CSV parsing implemented. OCR via Tesseract/ocrmypdf works. Zero-trust gateway is missing. |
| B — NER/RE | Built | Python `ner-service` using spaCy and IndicNER handles entity extraction. |
| C — Entity Resolution | Partially built | Schema tables exist. Write-proposal system (`graph-write-executor.service.ts`) executes controlled graph mutations. |
| D — Graph Analytics | Not started | No graph analytics implemented yet. |
| E — Dashboard | Partially built | Basic UI and Agent Chat UI exist. Pending proposal controls implemented. Network view missing. |
| F — Security & Governance | Partially built | `env.ts` handles centralized config. Graceful shutdown handles SIGTERM. RBAC via auth-server. |
| G — Face Recognition | Built | Face matching utilizes Pinecone. **Note:** Face vectors are not written correctly under Pinecone SDK 9 until P07 fix is applied. |
| H — Geospatial | Not started | `CrimeZoneScore` schema exists, but no implementation. |
| I — Hash-Chain Ledger | Built | Ledger is implemented as a **same-database hash chain** (Postgres), NOT a Fabric network. |
| J — Memory | Built | Uses `MemorySaver` entirely in-memory for the agent graph workflow. |
