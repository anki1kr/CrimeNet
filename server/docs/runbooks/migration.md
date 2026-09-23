# Migration Runbook

## Zero-Downtime Deployments
1. Deploy new app version (blue) alongside old (green).
2. Database schema must be backwards compatible (expand-and-contract pattern).
3. Run \`bun run db:migrate:deploy\` during CI/CD to apply additive migrations.
4. Run \`bun run graph:constraints\` for Neo4j indexes and constraints.
5. Create new Pinecone/Neo4j elements dynamically as data flows in.

## Rollback Steps
1. Stop blue containers and redirect traffic to green containers.
2. If DB migration broke old app, restore Postgres from PITR snapshot (see \`backups.md\`).
3. Restore Neo4j from dump.

## Bootstrap Environment
1. Set \`BOOTSTRAP_ADMIN_EMAIL\` in environment.
2. Run \`bun run bootstrap:admin\` to seed the initial admin invite.
3. Access \`/signup\` with the bootstrap email.
