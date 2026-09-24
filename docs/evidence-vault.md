# Evidence Vault & Secure Viewer

The Evidence Vault is the primary interface for managing, viewing, and exchanging evidentiary files within CrimeNet. It ensures strict adherence to Need-To-Know principles, chain of custody, and verifiable integrity.

## Architecture & Components

The client UI is split into several discrete modules under `client/features/evidence/components/`:

### 1. Vault Orchestrator
- **Grid, List, and Timeline views**: Toggles seamlessly between thumbnail-based visual grid, a high-density virtualized data table, and a sequential custody timeline.
- **Empty States**: Explicit designs for empty data, quarantine states, and denied access.

### 2. Upload & Ingestion
- **Upload Wizard**: A drag-and-drop queue for initial ingest, polling `GET /api/evidence/:id/timeline` for server-side processing stages (hashing, anchoring, analysis).
- **Import Wizard**: Specialized wizard for CDR and bank imports, mapping CSV columns to system fields and simulating a dry-run before commit.
- **Processing Ring**: Real-time visual cue for ingestion progress.

### 3. Secure Viewer
- **No Raw Object URLs**: Thumbnails and full-resolution viewer instances proxy through `/api/evidence/:id/tile/:page` for dynamic watermarking and access control.
- **DLP Protections**: Viewer chrome restricts the "Download" button strictly by the user's `hasDownloadGrant` permission. Contains an explicit "Enhanced Copy" toggle.
- **Side Panels**: Correlated OCR extraction and EXIF data rendering alongside the content. Renders derived face boxes natively over the canvas.

### 4. Integrity & Custody
- **Custody Panel**: A ledger-backed immutable timeline of the artifact's lifecycle.
- **Integrity Verifier**: Hits `/api/evidence/:id/verify` to execute a cryptographic check against the global HashBadge ledger and displays an animated result.

### 5. Access Request Cart
- Facilitates the "Blind Hit" process. Users can add un-authorized Level-0 hints to a shopping cart, and submit a batch access request (`POST /api/access/requests`) with specific purpose codes, urgency, and justifications.

## Security Invariants
- All tile and detail fetch requests are case-scoped via `/api/evidence/...`.
- All requests perform `resolveEvidenceAccess` on the backend.
- The UI strictly enforces Next.js `useCan` hooks for feature-gating download controls and workspace tabs.
