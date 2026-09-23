# Key Rotation

## Session Secret (BETTER_AUTH_SECRET)
1. Generate a new secret.
2. Better-auth currently invalidates old sessions if the secret rotates. Schedule this for maintenance windows.
3. Update `.env` and restart.

## Ledger Signing Key (EXPORT_SIGNING_PRIVATE_KEY)
1. Generate new Ed25519 pair.
2. Publish the new public key to the central registry.
3. Keep the old private key in cold storage for historic verification.
4. Update `.env` and restart.

## Service Keys (INTERNAL_SERVICE_KEY)
Used for Bun <-> FastAPI communication.
1. Update `INTERNAL_SERVICE_KEY` in all Python services and restart them.
2. Update in Bun `env.ts` and restart.
