# Deployment Guide
```bash
docker compose -f compose.prod.yml --profile onprem up -d
docker compose -f compose.prod.yml exec server bun run bootstrap:admin
```