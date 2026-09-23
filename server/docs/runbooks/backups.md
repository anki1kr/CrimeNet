# CrimeNet Backups & Recovery

## RPO & RTO Targets
- **RPO (Recovery Point Objective):** 1 hour (Postgres WAL archiving every 5 mins, Graph periodic dumps, Object Store versioning immediate).
- **RTO (Recovery Time Objective):** 4 hours for complete system rebuild from scratch.

## Postgres (Base Backup + PITR)
Postgres uses `pgBackRest` configured to stream WAL logs to S3.
- **Base Backup:** Runs daily at 00:00 UTC.
- **WAL Archiving:** Continuous.

**Restore drill:**
```bash
pgbackrest --stanza=crimenet restore --type=time --target="2026-09-24 10:00:00"
```

## Neo4j
Graph is ephemeral cache but backed up for fast RTO.
- **Dump:** `neo4j-admin database dump system --to-path=/backups`
- **Restore:** `neo4j-admin database load system --from-path=/backups/system.dump`

## Object Store
- S3 Bucket has **Versioning** and **Object Lock** (Compliance mode, 180 days) enabled.
- Ransomware proof by design.

## Restore Drill Script
A scripted restore drill is available in `scripts/restore-drill.sh`. It provisions a scratch docker-compose, loads latest backups, and runs:
```bash
bun run src/ledger/verify-chain.ts
```
