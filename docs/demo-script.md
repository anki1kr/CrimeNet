# CrimeNet 3-Minute Walkthrough Demo Script

> **Goal:** Deliver a crisp, 180-second live demonstration to judges showcasing CrimeNet's zero-trust evidentiary pipeline, RAG intelligence, graph analytics, cross-jurisdiction need-to-know controls, and cryptographically verified audit trails.

---

## ⏱️ Walkthrough At A Glance (3 Minutes)

| Timestamp | Phase | Role | Core Action | Key Takeaway |
|---|---|---|---|---|
| **00:00 – 00:30** | 1. Upload FIR + CDR | Inspector | Ingest FIR PDF & CDR CSV | Dual SHA-256/512 hash + Ledger anchor |
| **00:30 – 00:55** | 2. Ask Cited Question | Inspector | RAG Agent Query | Strict citation grounding with doc offsets |
| **00:55 – 01:20** | 3. Graph Intelligence | Inspector | Explore multi-hop network | Source Reliability scoring & Neo4j sync |
| **01:20 – 01:45** | 4. Unified Timeline | Inspector | Chronological playback | Synchronized CDR + Banking sequence |
| **01:45 – 02:10** | 5. Geospatial Map | Inspector | Deck.gl H3 clustering | High-density hot-spotting without PII leak |
| **02:10 – 02:30** | 6. Request Access | Inspector | Cross-scope cart checkout | Zero-trust Need-to-Know justification |
| **02:30 – 02:45** | 7. Approve Access | Supervisor | Approvals Inbox decision | Dual-control statutory authorization |
| **02:45 – 03:00** | 8. Audit Verify | Auditor | Chain integrity & Ledger | Cryptographic tamper detection in real time |

---

## 🛠️ Pre-Flight Setup & Sandbox Mode

1. **Start Services**:
   ```bash
   docker compose up -d
   ```
2. **Seed Synthetic Sandbox Dataset**:
   ```bash
   cd server && bun run sandbox:demo
   # Or with full clean reset:
   bun run scripts/sandbox-demo.ts --seed --reset
   ```
3. **Enable Sandbox Diagonal Ribbon** (in `client/.env.local` or environment):
   ```env
   NEXT_PUBLIC_SANDBOX_MODE=true
   ```
4. **Open Browser**: `http://localhost:3000`

### Demo Credentials
| User Role | Email | Password / Auth |
|---|---|---|
| **Investigating Officer** | `inspector1@crimenet.demo` | Dev Auth / Passwordless |
| **Supervisory Approver** | `supervisor@crimenet.demo` | Dev Auth / Passwordless |
| **Vigilance Auditor** | `auditor@crimenet.demo` | Dev Auth / Passwordless |

---

## 🎬 3-Minute Live Script

### 1. Upload FIR + CDR [00:00 – 00:30]
- **Role:** `inspector1@crimenet.demo`
- **Location:** Case Detail -> Evidence Tab (`/cases/case-demo-1`)
- **Action:**
  1. Open case **FIR-2024-MH-4019** (Bandra Jewelry Mart Armed Robbery).
  2. In the **Evidence** tab, upload a file of your own. The loaded sample files are short made-up text files that no pipeline has read.
  3. Open the uploaded file: show **SHA-256**, **SHA-512** and, once the ledger has taken it, its ledger entry.
- **Judge Narration:**
  > *"Every piece of evidence entering CrimeNet is fingerprinted with dual SHA-256 and SHA-512 hashes and anchored to an immutable ledger before extraction begins. Background pipelines automatically parse multi-lingual narratives and telecom dumps into structured entities."*

---

### 2. Ask a Cited Question [00:30 – 00:55]
- **Role:** `inspector1@crimenet.demo`
- **Location:** Case Detail (`/cases/case-demo-1`) -> Click **"Ask Agent"** drawer
- **Action:**
  1. Submit query:
     > *"What bank accounts and phone numbers are linked to Rahul Sharma, and what calls occurred right before the robbery?"*
  2. Point to the streaming response and the **interactive citation chips** linking to specific page offsets of the FIR and CDR exhibits.
- **Judge Narration:**
  > *"CrimeNet eliminates LLM hallucination in criminal investigations. Our RAG engine searches case-scoped vectors in Pinecone, enforcing strict citation grounding. Investigators can click any citation chip to jump directly into the evidentiary source document."*

---

### 3. Graph Intelligence [00:55 – 01:20]
- **Role:** `inspector1@crimenet.demo`
- **Location:** Case Detail -> **Graph** tab (or `/graph?caseId=case-demo-1`)
- **Action:**
  1. View the multi-entity network linking **Rahul Sharma** (Suspect), **Vikram Malhotra** (Associate), their phones, and HDFC/ICICI accounts.
  2. Click on the call record edge between `+919820123456` and `+919820987654`.
  3. In the right-hand **Inspector Panel**, point out **Source Reliability Tier: CORROBORATED** and **Confidence: 95%**.
- **Judge Narration:**
  > *"Our Neo4j graph isn't just nodes and edges—it's evidentiary truth. Every relationship is assigned a Source Reliability tier. Telecom CDR and verified banking records rank higher than unverified tips, giving commanders defensible intelligence."*

---

### 4. Unified Timeline [01:20 – 01:45]
- **Role:** `inspector1@crimenet.demo`
- **Location:** Case Detail -> **Timeline** tab
- **Action:**
  1. Scroll through the unified chronological event stream.
  2. Highlight the coordination pattern: phone calls occurring 50 hours prior, followed by an IMPS transfer of ₹2,50,000, leading directly to the incident timestamp.
  3. Toggle filter chips (Calls, Financial, Sightings).
- **Judge Narration:**
  > *"Investigators usually juggle spreadsheets and call logs in silos. CrimeNet synthesizes CDR, financial transactions, and incident logs into an IST-normalized timeline, revealing syndicate coordination patterns at a glance."*

---

### 5. Geospatial Density Map [01:45 – 02:10]
- **Role:** `inspector1@crimenet.demo`
- **Location:** Top Navigation -> **Map** (`/map?caseId=case-demo-1`)
- **Action:**
  1. Zoom in on Mumbai / Bandra.
  2. Show Deck.gl H3 hexagonal density clusters and cell tower coverage arcs.
  3. Click a hex cluster to see the aggregated activity count without exposing raw coordinates on public screens.
- **Judge Narration:**
  > *"Using Uber H3 spatial indexing and Deck.gl, CrimeNet aggregates cell tower hits and crime coordinates into density hexes. This prevents exact surveillance location leaks while highlighting operational staging zones."*

---

### 6. Request Cross-Scope Access [02:10 – 02:30]
- **Role:** `inspector1@crimenet.demo`
- **Location:** Global Search / Evidence Vault
- **Action:**
  1. Locate sensitive inter-state exhibit `Port_Terminal_Ledger_sample.txt` residing in Case **FIR-2024-MH-2088** (outside the officer's jurisdiction).
  2. Notice the access restriction overlay. Click **"Request Access"** to open the Need-to-Know cart.
  3. Select **Purpose Code: ACTIVE_INVESTIGATION**, set **Urgency: ROUTINE**, enter justification, and submit.
- **Judge Narration:**
  > *"CrimeNet enforces zero-trust data boundaries. An investigator cannot view evidence from another jurisdiction or case without an auditable statutory justification under Section 91 CrPC. Access is never implicit."*

---

### 7. Supervisor Approval (Dual Control) [02:30 – 02:45]
- **Role:** Switch account to `supervisor@crimenet.demo` (ACP Vikram Deshmukh)
- **Location:** Security & Audit Center -> **Approvals Inbox** (`/admin/audit-log`)
- **Action:**
  1. Open the pending request from PI Rajesh Patil.
  2. Review the requester context, target exhibit, and investigation justification.
  3. Click **"Approve as View"** with SLA monitoring.
- **Judge Narration:**
  > *"Dual-control authorization in action. The supervisory officer reviews the legal justification and grants calibrated, read-only access. The approval immediately unlocks the evidence with automatic access expiration."*

---

### 8. Audit Verify & Cryptographic Ledger [02:45 – 03:00]
- **Role:** Switch account to `auditor@crimenet.demo` (Vigilance Auditor Nair)
- **Location:** Security & Audit Center -> **Overview & Ledger Verification** (`/admin/audit-log`)
- **Action:**
  1. Point out the **Chain Integrity Card** displaying green status: `100% Valid Hash Chain`.
  2. Show the latest immutable audit log entries recording the access request, supervisor approval, and evidence reads.
  3. Click **"Verify Chain"** or inspect ledger block anchors.
- **Judge Narration:**
  > *"Every single query, evidence view, and supervisor approval is Merkle-hashed with SHA-256 and anchored to our ledger. If anyone tampers with a database row or audit log, the cryptographic chain breaks instantly. Complete transparency, zero trust."*

---

## 🚨 Troubleshooting & Recovery

| Issue | Quick Fix |
|---|---|
| Synthetic data missing or dirty | `cd server && bun run sandbox:demo --reset` |
| Graph visualization empty | Check Neo4j is up (`docker compose ps neo4j`), then re-run seed |
| Sandbox ribbon not showing | Verify `NEXT_PUBLIC_SANDBOX_MODE=true` in `client/.env.local` |
| Agent chat timeout | Verify `OPENAI_API_KEY` in `server/.env` |
