# Deployment

There is no production deployment file yet. `docker-compose.yml` is for one machine: it publishes the web
app and the API on `127.0.0.1` only and turns on sample sign-in and the job runner's development mode.

Before a hosted or on-premise installation, someone has to:

1. Set `NODE_ENV=production`, `AUTH_DEV_LOGIN=false`, and remove `INNGEST_DEV`, with real
   `INNGEST_EVENT_KEY` and `INNGEST_SIGNING_KEY`. The server refuses to start otherwise.
2. Put a reverse proxy with TLS in front and set `TRUST_PROXY=true`, `CLIENT_URL`, `BETTER_AUTH_URL`
   and `CORS_ORIGINS` to the public address.
3. Configure Google or another identity provider and `BOOTSTRAP_ADMIN_EMAIL`.
4. Back up both Postgres databases, the object store and the ledger's keys.
5. Go through the limits and legal items in [HANDOFF.md](HANDOFF.md).
