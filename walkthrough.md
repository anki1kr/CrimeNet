# Tabular Importers (P11)

## Changes made
- Rebuilt the tabular file importers to use a generic, profile-driven system `server/src/importers/*`
- Extracted and safely parsed all critical entity strings utilizing `libphonenumber-js`, `decimal.js`, and `luxon`. Added dedupe checking with raw hashes.
- Removed arbitrary memory buffering replacing it with streaming iterators via `exceljs` and `csv-parse`. 
- Added support for explicit date formatting resolving the `DD/MM` versus `MM/DD` ambiguity and proper time zone anchoring (Asia/Kolkata).
- Re-architected Phone fields: separated out `imei` and `imsi` into a `PhoneDeviceHistory` one-to-many relationship attached to a Target. 
- Integrated human-in-the-loop preview step before execution, safely rejecting mismatched profiles, enforcing RBAC requirements and writing to the audit stream.
- Replaced the older AI graph ingestion pipeline with the explicit `commitImport` wrapper.

## What was tested
- Unit tests written for mapping, normalization, detection, business rules, and importing workflows in `server/src/importers/*`.
- Successfully validated against generated Indian data fixtures checking for edge cases (`lakhs`, `BOM headers`, `Windows-1252/UTF-8`). 
- Verified schema correctness via the `bun test --isolate` suite.

## Validation Results
- `bun run typecheck`: 0 errors.
- `bun test --isolate`: 142 tests passing across the suite.
- `bun run check:size`: No file size warnings.
- The work has been committed atomically to the local git state.


## Insider Threat Program (X3)
- Implemented risk-engine, conflict-of-interest, JML webhook lifecycle, and review queues.
- 100% test coverage for the insider module.
- Schema migrated.

## Production Infrastructure (P26)
- Renamed dev compose file to docker-compose.dev.yml and configured docker-compose.yml for production with bridge networks and no source mounts.
- Configured read-only root filesystems and 	mpfs mounts for all services.
- Limited exposed ports to client and server.
- Transitioned to env_file for secrets management.
- Setup .github/workflows/main.yml with integration testing via docker compose.

## Sentinel Design System (U1)
- Established dark-first ink/navy theme using Tailwind v4 @theme.
- Integrated colorblind-safe Okabe-Ito semantic palette.
- Self-hosted Inter, JetBrains Mono, and Noto Sans Devanagari offline.
- Built robust Sentinel Shell (NavRail, CommandBar, ClassificationBanner, SandboxRibbon).
- Delivered 11 highly dense UI components optimized for the operations console context.
- Replaced default landing page with a redirect to the role-aware home (/cases).
- Removed unused components (e.g. mode-toggle).
- Implemented WCAG 2.2 AA contrast tests via contrast.test.ts.
