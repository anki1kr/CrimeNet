# CrimeNet Demo Script

This script walks judges through a full demonstration of the CrimeNet platform, highlighting Role-Based Access Control, Graph Analytics, Zero-Trust Ingestion, Entity Resolution, and Immutable Auditing.

## Preparation
1. Ensure the stack is running: `docker compose up --build -d`
2. Ensure the synthetic data has been seeded by running: `bun run server/scripts/generate-synthetic-data.ts`
3. Have your browser open to `http://localhost:3000`

---

## 1. Role-Based Access & Onboarding (ADMIN)
**Goal:** Show that registration is secure and the system relies on an invite-only flow.
- Navigate to `http://localhost:3000/sign-in`
- Sign in as `admin@crimenet.demo` (the seeded ADMIN).
- Navigate to the **User Management** panel (`/admin/users`).
- Demonstrate the ability to invite a new user, pointing out the required `Police Station` constraint for `INSPECTOR` roles.

## 2. Ingestion & Semantic Text (INSPECTOR)
**Goal:** Demonstrate the zero-trust data ingestion pipeline and NL-query capability.
- Sign out of the ADMIN account and sign in as `inspector1@crimenet.demo`.
- Navigate to a specific case dashboard (`/cases/{caseId}`).
- **Upload Evidence**: Click the upload evidence button (`POST /api/evidence/upload`), uploading a text FIR. Explain that the backend fires an `Inngest` pipeline that chunks, extracts NER entities, and securely stores semantic data into a Pinecone vector namespace.
- **NL Query**: Navigate to the NL-Query Interface (`/cases/{caseId}/nl-query`).
- Type: "Who was involved in the bank robbery?"
- The system will query the Pinecone vectors securely bound to this Case's namespace and return an LLM-synthesized response.

## 3. Entity Resolution & Vision Pipeline
**Goal:** Show how fragmented intelligence is merged logically.
- Navigate to the **Entity Resolution** dashboard (`/entity-resolution`).
- The synthetic seed script explicitly generated a "same face, two FIRs, two different names" scenario.
- Locate the pending `FaceMatchCandidate` linking "Rahul Sharma" and "R.S. alias Bhai".
- **Review**: Approve the merge. Explain that the `EntityResolutionCandidate` (`POST /api/entity-resolution/:id/resolve`) safely reconciles the Postgres rows and triggers an idempotent MERGE in Neo4j via the Write-Through pipeline.

## 4. Graph Analytics & Explainability
**Goal:** Visualize the network and justify connections via Source Reliability.
- Navigate to the **Graph Visualizer** (`/graph`).
- Notice the Caviar-style hierarchy seeded earlier. The `reagraph` component actively renders the network.
- Click on a specific Edge (e.g., a Call Record). 
- The **Explainability Panel** opens, displaying the `SourceReliabilityTier` (e.g., `CORROBORATED` / `95% Confidence`). This demonstrates the `GET /api/graph/:caseId/edges` endpoint attaching zero-trust anomaly metrics directly to relationships.

## 5. Geospatial Intelligence
**Goal:** Render clustered crime data using Uber's H3 indices.
- Navigate to the **Map** (`/map`).
- The UI will render hexagonal H3 bands representing crime density. The synthetic data script intentionally clustered coordinates to demonstrate density banding rather than scattered individual pins.

## 6. Immutable Ledger & cryptographic hash-chain Export
**Goal:** Demonstrate cryptographically secure evidence handling.
- Navigate back to the Case dashboard (`/cases/{caseId}`).
- Click **Export Case Data**. This triggers the `POST /api/cases/:id/export` route via the newly generated strongly-typed `openapi-fetch` client.
- Navigate to the **Ledger Explorer** (`/ledger`).
- You will see a live view polling `GET /api/ledger/explorer`. This displays the mocked Hyperledger Fabric network (the Postgres fallback) successfully anchoring the hash of your export/evidence.

## 7. Zero-Trust Audit Log (AUDIT_LOGGER)
**Goal:** Prove complete oversight and Insider Threat Detection.
- Sign out of the Inspector account.
- Sign in as `auditor@crimenet.demo`.
- Navigate to the **Audit Log** (`/admin/audit-log`).
- Show the immutable records of the previous steps (e.g., the Evidence Upload and the Entity Resolution approval).
- Point out any anomalies flagged by the `anomaly-insider-threat.service.ts` (e.g., if you clicked export multiple times rapidly, the velocity trigger will highlight it).

---

## Appendix: Smoke-Test Checklist

Before beginning the demo for judges, verify these core subsystems are active:

- [ ] `docker compose ps` shows all containers running (`neo4j`, `ner-service`, `face-recognition-service`, etc.).
- [ ] No `500 Internal Server Error` when loading the React application (`http://localhost:3000`).
- [ ] Login using the mock seeded user `inspector1@crimenet.demo` succeeds.
- [ ] Visiting `/map` loads without crashing and successfully fetches H3 data.
- [ ] Visiting `/graph` successfully pulls Neo4j relationships.
- [ ] Submitting a test NL-Query returns a response (validating OpenAI/Pinecone connectivity).
- [ ] Generating an Export successfully writes to the Mock Ledger.

