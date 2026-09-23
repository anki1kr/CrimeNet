# STRIDE Data-Flow Diagram

```mermaid
flowchart TD
    Client -->|HTTPS| Traefik
    Traefik -->|HTTP| Server
    Server -->|Postgres Wire| DB[(Postgres)]
    Server -->|Bolt| Graph[(Neo4j)]
    Server -->|S3 API| Minio[(Evidence)]
    Server -->|REST| Ledger[Ledger Service]
    Server -->|REST| Python[Python AI Services]
```

- **Spoofing**: Mitigated by Better Auth + MFA.
- **Tampering**: Append-only Ledger anchoring (`server/src/ledger/`).
- **Repudiation**: Every action uses `audit.record`.
- **Information Disclosure**: Internal networks in `compose.prod.yml`. Only Traefik on port 443.