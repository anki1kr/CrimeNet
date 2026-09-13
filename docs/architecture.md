# CrimeNet Architecture Trade-offs

During rapid hackathon development, certain enterprise-grade infrastructure components are mocked or simplified.

## Zero-Trust Gateway
In a production deployment, external feeds (e.g., CDR dumps from TelecomOrg, Bank transactions from BankOrg) would route through a strictly configured mTLS reverse-proxy (such as Traefik or Caddy). For this demo, standing up a full reverse proxy is impractical. 
**Trade-off:** We implemented a `zero-trust-gateway.middleware.ts` that enforces a reusable API-key/short-lived-token check at the application layer to mimic the ingress validation.

## Key Management (KMS/Vault)
Production environments require a dedicated secrets manager (HashiCorp Vault or AWS KMS) to handle cryptographic keys, database credentials, and rotation policies.
**Trade-off:** We provided a thin wrapper seam in `key-management.client.ts`. For the demo, this client falls back to reading from local `.env` variables, saving the overhead of provisioning a local Vault cluster while preserving the architectural abstraction.
