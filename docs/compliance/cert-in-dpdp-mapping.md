# CERT-In & DPDP Rules 2025 Mapping

## CERT-In 2022 Directions
1. **6-hour reporting**: See `docs/runbooks/incident-response.md`.
2. **180-day log retention**: Enforced via `AUDIT_RETENTION_DAYS=180` in `server/src/ops/retention.job.ts`.
3. **NTP Sync**: Server uses NPL India (`time.nplindia.org`) via Chrony container in `compose.prod.yml`.

## DPDP Rules 2025 (Rule 6/7)
1. **Encryption & Masking**: Implemented via `/unmask` APIs (P04) and `AppError.forbidden`.
2. **Access Control**: RBAC matrix + `requireAuth` & `requirePermission` middlewares.
3. **Logging**: Append-only audit trail in Postgres `AuditLog` with SHA-256 ledger chaining (`server/src/ledger/`).
4. **Erasure**: Court-ordered erasure (dual-approval) in `server/src/ops/erasure.service.ts` with tombstoning.