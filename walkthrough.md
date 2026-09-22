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
