# Disk Full Procedure

1. Find the culprit: `du -sh /* | sort -rh`
2. If it's Postgres WAL logs: verify `pgBackRest` is successfully pushing to S3. If S3 is unreachable, WALs pile up.
3. If it's Docker logs: `docker system prune` or truncate `/var/lib/docker/containers/*/*.log`.
4. If it's Neo4j transactions: adjust `db.tx_log.rotation.size` in Neo4j config.
