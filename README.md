# CrimeNet

A case workspace for investigators: put in the FIR, call records, bank statements, reports and photos of a
case, and read them back as a timeline, a link chart, a money trail, call analysis and a map, with the
source behind every item. Every file is hashed and recorded on a ledger, and every read of case data is
written to an audit log.

What is built, what is not and what has never been tried against a real service is listed in
[HANDOFF.md](HANDOFF.md). Read it before relying on any part.

## Run it

Needed: Docker with Compose v2. Nothing else, and no third-party key.

```bash
bash scripts/dev-up.sh        # or: make up
```

This creates `.env` with fresh local secrets, builds the images, prepares the databases and waits until
every service is healthy. The first build downloads models and takes several minutes.

Open <http://localhost:3000> and pick a sample account on the sign-in page. To use other ports, set
`CLIENT_PORT` and `API_PORT` in `.env`.

Load the fictional sample cases (needs [Bun](https://bun.sh) on the host):

```bash
cd server
bun install
bun run dev:seed
```

With a non-default web port, run it as `CRIMENET_URL=http://localhost:<port> bun run dev:seed`.

| Command | What it does |
|---|---|
| `make logs` | Follow the service logs |
| `make down` | Stop, keeping the data |
| `make reset` | Stop and delete this project's data |

## What runs

| Service | Role |
|---|---|
| `client` | Web app (Next.js) |
| `server` | API (Bun, Express), background jobs |
| `postgres` | Records and text/face vectors (pgvector) |
| `neo4j` | Link graph |
| `objectstore` | Evidence files (S3 API) |
| `ledger-service` | Hash-chain ledger, with its own database |
| `inngest` | Job runner |
| `ner-service`, `face-recognition-service`, `document-analysis-service` | Extraction, faces, OCR |

## Settings

`.env.example` lists every setting with a one-line description; it is generated from
`server/src/config/env-docs.ts` (`cd server && bun run env:example`). A feature without its setting is shown
in the app as not configured.

| Feature | Settings |
|---|---|
| Questions in plain language, extraction by a language model | `LLM_API_KEY`, and for a provider other than the default `LLM_BASE_URL`, `LLM_MODEL_FAST`, `LLM_MODEL_STRONG` (any OpenAI-compatible endpoint) |
| Meaning search | `EMBEDDING_MODEL` and `EMBEDDING_DIM`, plus `EMBEDDING_API_KEY` / `EMBEDDING_BASE_URL` if another provider serves them; `EMBEDDING_MODEL=none` if there is none |
| Google sign-in | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `ALLOWED_GOOGLE_WORKSPACE_DOMAIN` |
| Other identity provider | `OIDC_ISSUER`, `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET` |
| First administrator | `BOOTSTRAP_ADMIN_EMAIL` |

The sign-in redirect address to register with Google or another provider is
`<web app address>/api/auth/callback/google` (locally `http://localhost:3000/api/auth/callback/google`).

Check the filled-in keys, one real call each:

```bash
cd server && bun run check:keys
```

## Checks

```bash
bash scripts/verify.sh            # types, lint, tests and build for server, client, ledger and Python services
SKIP_PYTHON=1 bash scripts/verify.sh
```

Install first: `bun install` in `server`, `client` and `ledger-service`, and
`pip install -r requirements.txt pytest "httpx<0.28"` in each Python service.

## Production

There is no production deployment file yet. See [HANDOFF.md](HANDOFF.md). The sample sign-in and the job
runner's development mode are refused when `NODE_ENV=production`.

## More

- `RESEARCH.md`: the specification.
- `docs/fix/`: audit of the code, decisions taken, design, progress, and requirement-by-requirement status.
- Other files in `docs/` describe intended designs and may be ahead of the code.
