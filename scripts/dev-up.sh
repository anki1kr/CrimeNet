#!/usr/bin/env bash
# One command: create local secrets, build and start the whole stack, wait for health.
set -euo pipefail
cd "$(dirname "$0")/.."

if command -v bun >/dev/null 2>&1; then
  bun scripts/setup-env.ts
else
  docker run --rm -v "$PWD:/repo" -w /repo oven/bun:1.3.14 bun scripts/setup-env.ts /repo/.env
fi

docker compose up -d --build --wait
docker compose ps
