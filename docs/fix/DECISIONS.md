# Decisions

| ID | Decision | Why |
|---|---|---|
| D-001 | Better Auth tables follow the installed plugins' own schema (better-auth 1.7.2, passkey 1.7.2) | The spec's column names do not match the installed version |
| D-002 | Grants added for `cdr`, `money`, `offence`, station and warrant resources | Routes asked for permissions no role held |
| D-003 | Blank environment values count as unset | A copied example file stopped startup |
| D-004 | No mock rows are backfilled into ledger, approval or dashboard views | Runtime code must never invent data |
| D-005 | Work is on `fix/rebuild`, pushed after each finished item; `main` changes only on the owner's word | Owner asked for commit and push as work progresses |
| D-006 | The partial typed-settings work already verified on the branch is kept (`174b1fc`) | Gate was green; redoing it adds nothing |
| D-007 | The spec read of 2026-12-15 counts; relevant sections are re-read when an item is built | Spec unchanged since; a resumed session must not restart |
| D-008 | A sixth traceability status, `superseded`, is used where a later spec section replaced a row | Later sections override earlier ones |
| D-009 | `versitygw` is the local object store | MinIO's community images are no longer maintained |
| D-010 | pgvector uses exact cosine search, no HNSW index; it replaces the spec's "Pinecone only" rows | Correct results first; the column has no fixed dimension, which HNSW needs |
| D-011 | The face model licence acknowledgement is required only for the `insightface` engine | The default OpenCV engine carries no such restriction |
| D-012 | Settings tests use variables that are still required | Third-party keys became optional, so they no longer stop startup |
| D-013 | `docker-compose.dev.yml` and `prisma/trgm.sql` are removed | One compose file plus overrides; the index is now a migration |
| D-014 | A grant may also be given up by its holder | Removing your own access is never a risk |
| D-015 | The readiness endpoint returns states only, never error text | It is unauthenticated; details go to the server log |
| D-016 | Two-approver policy, auto-approval grants and the break-glass route are not built yet | Recorded as open defects; the screen says what is not available |
| D-017 | Two ledger screen tests that required "intact" and checkpoint names before any check ran were replaced by stricter ones | They asserted invented data |
| D-018 | Audit entries are written directly and chained under a database advisory lock, not queued | The queued event had no consumer, so those entries were never written |
| D-019 | Audit rows written before the chain existed are not re-hashed; local development data is recreated | Back-filling hashes would certify rows that were never protected |
