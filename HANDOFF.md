# Handoff

What CrimeNet does today, how to run it, what has to be supplied, and what is not done or not verified.
Requirement-by-requirement status is in [docs/fix/TRACEABILITY.md](docs/fix/TRACEABILITY.md).

**It is not ready for real case data.** It runs and the main investigation path works on fictional data.
The gaps under "Before real use" have to be closed first.

Of the 1,259 requirements still in force, 750 work and 509 are broken or missing (2026-12-16). The list below
holds the ones that matter most before real use, not all of them.

## Run it

```bash
bash scripts/dev-up.sh                     # needs Docker only
cd server && bun install && bun run dev:seed   # optional: fictional sample cases, needs Bun
bash scripts/verify.sh                     # the whole gate
```

See [README.md](README.md) for ports, settings and what each service does.

## Keys and accounts to add

All go in `.env`. None is needed to start. After filling any, run `cd server && bun run check:keys`, which
makes one real call per service.

| Setting | Where to get it | What it turns on |
|---|---|---|
| `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL_FAST`, `LLM_MODEL_STRONG` | Any provider with an OpenAI-compatible API, or a local model server such as Ollama | Questions in plain language, answer checking, extraction by a language model |
| `EMBEDDING_API_KEY`, `EMBEDDING_BASE_URL`, `EMBEDDING_MODEL`, `EMBEDDING_DIM` | A provider with an embeddings endpoint. `EMBEDDING_MODEL=none` if there is none | Meaning search over case text |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `ALLOWED_GOOGLE_WORKSPACE_DOMAIN` | console.cloud.google.com, OAuth client. Redirect address: `<web app>/api/auth/callback/google` | Google sign-in |
| `OIDC_ISSUER`, `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET` | The agency's identity provider | Sign-in without Google |
| `BOOTSTRAP_ADMIN_EMAIL` | The first administrator's address | An invitation created when the stack is prepared |
| `HF_TOKEN` | huggingface.co | Gated language models for Indian-language names |
| `TSA_URL` | A timestamping authority | External timestamps for the ledger (not working yet, see below) |

A case marked above `ROUTINE` is not sent to an outside provider unless
`EXTERNAL_PROVIDER_ALLOWED_CLASSIFICATIONS` allows it.

## What could not be tested

- Sign-in with Google or another identity provider: no client credentials were available. Only the sample
  sign-in was used.
- The embeddings endpoint and meaning search against a real provider.
- The language model was tried with a few questions on fictional cases only. Answer quality has not been
  measured (`bun run eval:rag` exists).
- OCR was tried on rendered text, not on real scans or phone photographs.
- Face matching accuracy. Only that the pipeline runs, on synthetic faces.
- Load, restore from backup, and failure of one service while others run.
- Keyboard and screen-reader use has been spot-checked, not audited.

## Before real use

### Sign-in and access

- **The second factor is not enforced.** A user who never enrolled passes the check, and the web app has no
  enrolment screen. Where the design asks for a fresh check before a sensitive action (warrant approval, undoing
  a merge, restricted downloads), nothing is re-checked.
- An open tab keeps its session alive, because background refreshes count as activity.
- Sign-in, sign-out and failed sign-in are not written to the audit log.
- The insider risk score counts only refused case reads and decoy hits. It does not compare officers with their peers.
- A warrant for bulk financial access is not enforced: nothing defines what "bulk" means.
- An officer assigned to a case can download its routine files without a separate grant, whatever their role.
- The administrator who asks for a court erasure can also give the administrator's approval. There is no erasure
  screen, and an erasure leaves the chat memory in place.
- The web app has no way to request access to a sensitive file on your own case.
- Tower-dump and sensitive-person warrants need two different supervisors. The sample sign-in has only one, so
  invite a second to try them.

### Evidence and documents

- Only images are watermarked. PDF, Word, Excel and CSV downloads are not marked. The image mark does not
  survive re-saving as JPEG or resizing.
- Original files inside a case export are not masked, and neither is the money watch-list CSV.
- The download budget has no weekly limit.
- Legacy `.doc` files are rejected.
- External timestamping (`TSA_URL`) and ledger checkpoints do not work yet.

### Data handling

- Data comes in by signed-in upload. There are no per-source keys for automatic feeds, and the gateway check
  written for them is not attached to any route.
- Personal data of people unrelated to a case is not removed before it enters the graph.

### Running it for an agency

- There is only a local Compose file. It enables the sample sign-in and is not a production setup.
- Monitoring is not connected: `/metrics` needs a signed-in administrator, so a collector cannot read it.
- There are no backup scripts. `server/scripts/restore-drill.sh` refers to files that do not exist, and the
  scripts in `server/scripts/k6` are not real load or failure tests.

### Legal and licensing

- **Map:** no basemap file is included. Supply `client/public/tiles/india.pmtiles` or set
  `NEXT_PUBLIC_MAP_TILES_URL`. OpenStreetMap data is under the ODbL, and its international boundaries differ from
  India's official ones, so use an approved boundary layer.
- **Face matching:** the default engine is OpenCV YuNet and SFace. The optional InsightFace models need a
  commercial licence, and the service will not start with them until `FACE_MODEL_LICENSE_ACK=true`.
- Face matches, inferred links and chat answers are leads. A person has to check each one against the source.
- Nobody has reviewed this for admissibility of electronic evidence or for data-protection law.
