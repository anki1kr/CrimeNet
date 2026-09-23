#!/bin/bash
set -e

echo "Starting Restore Drill into scratch environment..."

# 1. Bring up scratch containers
docker-compose -f docker-compose.scratch.yml up -d db neo4j ledger

# 2. Restore DB
echo "Restoring Postgres..."
docker exec scratch-db pg_restore -U crimenet -d crimenet /backups/latest.dump

# 3. Restore Graph
echo "Restoring Graph..."
docker exec scratch-neo4j neo4j-admin database load neo4j --from-path=/backups/neo4j.dump

# 4. Verify Ledger and Audit Chain
echo "Verifying Ledger..."
export DATABASE_URL="postgresql://crimenet:crimenet@localhost:5433/crimenet"
bun run src/ledger/verify-chain.ts

echo "Restore drill completed successfully."
