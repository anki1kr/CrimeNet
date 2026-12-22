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
| D-016 | Two-approver policy, auto-approval grants and the break-glass route are not built yet | Recorded as open defects; the screen says what is not available. All three are built now (see D-033, D-041, D-042) |
| D-017 | Two ledger screen tests that required "intact" and checkpoint names before any check ran were replaced by stricter ones | They asserted invented data |
| D-018 | Audit entries are written directly and chained under a database advisory lock, not queued | The queued event had no consumer, so those entries were never written |
| D-019 | Audit rows written before the chain existed are not re-hashed; local development data is recreated | Back-filling hashes would certify rows that were never protected |
| D-020 | The timeline export dialog with an unverified Section 65B claim is replaced by the signed case package; two unused screens are removed; telemetry logs metric names and values only | A legal claim the code could not support |
| D-021 | Undoing a merge needs the `unmerge` permission (supervisors), and merging needs `decide` on every case that holds the source record | A merge rewrites records in all of those cases |
| D-022 | A merge records every row it moved or dropped; merges without that record are not undone automatically | Guessing what moved could attach records to the wrong person |
| D-023 | The map has no jurisdiction boundary layer; the station filter stays | The database holds no boundary geometry |
| D-024 | A `VIEWER` assignment can read, verify and search, but not write, download or erase chats | Least privilege; the access owner may loosen this |
| D-025 | A `read` grant still covers download and verify in the role matrix | Changing it alters what every role may do; left for the access owner |
| D-026 | From 16 Dec 2026 `main` is kept in step with `fix/rebuild` (fast-forward only) after each gated fix; replaces the second half of D-005 | Owner asked for it |
| D-027 | An upload is refused (503) when the configured virus scanner cannot answer | Accepting an unscanned file as evidence is worse than asking the officer to retry |
| D-028 | Server-side encryption is requested from the object store only when `S3_SSE` is set | The local store rejects the header; it has no encryption at rest, a deployment should set it |
| D-029 | Without an embeddings provider the indexing stage is marked skipped and the document still completes | Evidence processing must not depend on an optional cloud model; search is missing until indexing runs |
| D-030 | People named in documents get a case role from the recogniser's label; a complainant is stored as `WITNESS` | The role list has no complainant value |
| D-031 | Victims of sexual offences are not yet marked sensitive automatically | Needs a rule on which offence sections trigger it; open follow-up |
| D-032 | Flagged libraries are fixed by upgrading, with `overrides` only where a parent pins an old version; Next.js moves to 16.5.2 | Published critical flaws in 16.3.3 |
| D-033 | Emergency access needs the officer's own urgent request for the case to be past its deadline and still unanswered; it is view only | The later need-to-know section narrows the earlier general description |
| D-034 | The officer-side button for emergency access is left to the frontend redesign; the server route is complete | The screen it belongs on is being rebuilt |
| D-035 | Downloading asks for the `download` right by name, so view-only assignments and emergency access cannot take a copy | They could, because the check only asked for `read` |
| D-036 | The link chart is read from the database records, not from the graph store's ids | It needs names, numbers, amounts, times and the source file of every line |
| D-037 | Above 300 boxes the chart uses the WebGL view; arranging 600 boxes takes about 0.6 s | Past that, one element per box is slow to pan |
| D-038 | `elkjs` (EPL-2.0) arranges the chart | The mission names it; used unmodified |
| D-039 | Fonts stay self-hosted through `@fontsource` rather than `next/font/local` | Already self-hosted with no request to a third party |
| D-040 | The two-step page says the check cannot be run on screen yet | No enrolment or verification screen exists, and a made-up one would be worse |
| D-041 | Approvers come from the case that holds the file, not the case the requester linked | The requester chooses the linked case, so their own colleagues could approve access to another case. The spec asks for originator control |
| D-042 | If leaving out the requester's supervisors would leave a file with nobody able to decide it, they are allowed back in | No reporting line is stored, so "their chain" means every supervisor of the station; the strict reading made same-station restricted requests impossible to decide |
| D-043 | Software records a person as a suspect only when the file itself names them in its accused field; a model reading "accused" from the wording records only that they are named | A 54% guess had marked a person merely seen with another as a suspect |
| D-044 | Structured answers are requested from the model as tool calls, not as a JSON-schema response format | Compatible endpoints differ in what schema they accept; tool calls work on all of them |
| D-045 | A case whose text fits the model's context is read whole; only a longer one is searched | Exact-phrase and meaning search both missed facts that were in a short file, and meaning search needs a second provider |
| D-046 | Answers do not use graph facts yet; a question about links is answered from the files' text | The graph lookup in the chat was an empty placeholder |
| D-047 | A change proposed in the case chat can be decided by anyone whose role grants graph approval on that case, not only by the officer who asked; no role gained a permission | The permission matrix gives approval to supervisors only, so an inspector's proposal could never be decided |
| D-048 | The model names the people and things in a proposed change; the server finds their records inside the case | A model cannot know database ids, and any id it produced would be invented |
| D-049 | Approving a link that is already on record writes nothing and says so | The same change can be asked for twice, and two rows would read as two sources |
| D-050 | Searching other cases matches the exact words in file text, not their meaning, and the daily limit is counted over 24 hours whichever inquiry is named | Meaning search needs a second provider and only ever looked inside the caller's own case; a new inquiry reset the limit |
| D-051 | A requester sees a file's name only after the file is approved | A file name can carry a person's name, and anyone can now turn up a file by searching |
| D-052 | Under a grant a file is readable only as watermarked pages; its extracted names and numbers, history and case stay with the case's officers | The detail call returned everything read out of the file, without any watermark |
| D-053 | A case keeps at least one owner, and only officers of its own station can be added to it | An assignment opens the case and, for investigators, the right to decide requests for its files |
| D-054 | No face is attributed to a person until an officer decides; only confirmed faces are compared against, and a resemblance below 0.363 cosine similarity (OpenCV's published SFace figure) is not offered | Unconfirmed guesses had been feeding later matches, and there was no lowest score at all |
| D-055 | The HIGH / MEDIUM / LOW confidence labels and their calibration file are removed; the similarity number is shown and called uncalibrated | The file's thresholds were made up by a script and had never been measured |
| D-056 | Children, people marked sensitive and merged records are never put forward by face matching | A resemblance must not reveal a protected identity |
| D-057 | The canned "insider inbox" and "random review" panels are removed; the alerts tab lists the alerts in the database, and nobody can act on an alert about themselves | Both panels showed made-up people and figures |
| D-058 | A read is written to the audit log when the response is over, and only as SUCCESS if it succeeded | Logging on the way in recorded SUCCESS and then DENIED for the same refused request |
| D-059 | The ledger explorer is headed "Audit entries", not "immutable" | Entries are hash-linked, but nothing in the database stops a row being changed |
| D-060 | An alert the system raises about itself names no user, and is not raised again while one is open for the same thing | Ledger and face-index alerts had named a user that does not exist and were never saved |
| D-061 | Reading a file again replaces what was read before; if an officer has decided about a face in it, its faces are not looked at again | A second run had added everything twice |
| D-062 | A spreadsheet date is read as the clock time the sheet shows, and taken as Indian time | Excel stores no time zone |
| D-063 | The map's draw, circle and measure buttons, the tower and hotspot switches and the typed station id are removed; playback shows incidents in the order they happened | The buttons and switches changed nothing, and nobody knows a station by its database id |
| D-064 | A map snapshot is saved only after the audit log has accepted the record of it | An export that was not written down must not leave the system |
| D-065 | The account list, suspend, restore and sign-out go through the app's own audited endpoints (`/api/users`), not the sign-in library's admin API | That API only admits a role spelled `admin`, which nobody has, so it refused every administrator |
| D-066 | The sample loader stores short made-up text files and fingerprints what it stored; it writes no ledger id, and records itself through the audit service | It had written invented hashes, ids ending `-verified`, and a hand-made audit entry that would break the chain |
| D-067 | A map cell is red at a weighted score of 10 (about five fresh thefts), on a fixed scale, not relative to the busiest cell | Relative scaling painted one theft in a quiet set red; the mark is a judgement call and can be tuned |
| D-068 | The database refuses to update or delete audit entries, and the retention job only counts those past their period | The spec calls for an append-only log; deleting old rows also breaks the hash chain |
| D-069 | Bulk export means 10 or more in 5 minutes (critical) or more than 50 in 30 days (high); refusals: 5 in 5 minutes | Three exports had raised a critical alert |
| D-070 | `bun run dev:seed` is one HTTP-only loader of fictional cases (SEED-101 to 107); the old generators and folder importer are removed, along with `@faker-js/faker` | They no longer ran against the current schema, and they wrote rows directly instead of going through upload and import; git history keeps them |
| D-071 | Request limits are 1500 per officer and 6000 per address in 15 minutes (50 per officer for model, face and export requests); job callbacks and health checks are not counted; there is no failed-password lock-out | 300 per address stopped a whole station within minutes and counted the job runner too. Sign-in is Google or OIDC only, so there is no password to guess |
| D-072 | A case is archived only by the archive action, and an archived case cannot be edited | Editing the status had skipped the supervisor permission, the reason and the legal-hold check |
| D-073 | Only a supervisor may move a cell tower already on record; an inspector's tower file adds the new ones and reports how many were left as they were | The table is shared by every case, so one upload could move where another case's calls appear |
| D-074 | The money trail and the UPI graph need no warrant; a watch-list still does | They read only the statements already imported into the case, which the officer can open anyway |
| D-075 | A possible identity match is scored on the name plus shared phone, account, vehicle, confirmed face, date of birth and case or place. The same name alone stops at 0.85, part of a name counts only beside a shared number or face, and different birth dates lower the score. Up to five are queued per person, best first; none is merged without an officer, and a decided pair is not asked about again | Only the single best name match had been kept. The weights are judgement calls, not measured |
| D-076 | When a name in a question fits several people of the case, the chat asks which one and looks nothing up until it is told | It had answered without saying the name was ambiguous |
| D-077 | The chat can propose that two people are associates or family; it can no longer propose that they were seen together. Neither tie can be proposed for a minor | A sighting needs a time and a place, and the old one was saved with the moment of approval as its time |
| D-078 | The map reads scores stored for the last 30 days, for all stations and for each one. They are redone every six hours and within seconds of a case being registered or moved; any other period is worked out on request | The map had recomputed every score on every visit |
| D-079 | A pair is pointed out when their first call or transfer falls within 7 days before the incident and one of them has older records of that kind | Without older records the files may simply start that week. Seven days is a judgement call |
| D-080 | A transfer is judged by its own account's last 30, or by the whole case when that account has fewer than 5 earlier ones. A busy day needs at least 5 transfers and a week of records before it. Nothing within 50% of the usual is flagged | One rich account hid odd transfers on a poor one, and very steady accounts gave false flags. The limits are judgement calls |
| D-081 | A name read from prose is stored at 0.5 confidence, one from a labelled field at 0.8, anything from social media at 0.4 | Every name was stored at 1.0, as if an officer had confirmed it. Rows saved before this keep 1.0, because nothing tells them apart from confirmed ones |
| D-082 | A face search is recorded after it has run and before its answer is sent, in one row with the scores | Two rows would count one search twice in the misuse checks. If the row cannot be written, no answer is given |
| D-083 | A finding names only files of its own case | An owner or a family tie may be known from another case's file, which the reader may not be allowed to see |
| D-084 | An export's provenance is the request that made it: officer, time and the files picked. It does not list other officers' searches on the case | Those searches are in the audit log, and a package given to a court would expose them to everybody who reads it |
| D-085 | The ledger entry is in anchor.json beside the signed manifest, not inside it. When the ledger is down the export is still made and says it is not anchored | The entry is made from the manifest's own hash, so the manifest cannot name it. A package that then fails to upload leaves a harmless entry behind |
| D-086 | A PDF page with letters its font does not name is read from its picture, and only text in the other fonts of the page is taken from the file | Police FIR printouts look like good text but their Hindi comes out as codes. English and digits in the intact fonts are exact, which a picture reader is not |
| D-087 | The printed labels of the NCRB FIR form go through rules only; the models read the complainant's account | The models take "complainant" and "accused" on the form for people. The names on the form come from its own fields, and leaving the labels out saves most of the time |
| D-088 | An outgoing call that does not say which case it is for counts as restricted and is refused. NONE stops all case text, IN_BOUNDARY_HOSTS names servers inside the network | A forgotten label must stop data, not let it out. With Pinecone this also stops face vectors, unless its host is marked as inside |
