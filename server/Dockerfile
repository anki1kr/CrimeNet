# Targets: `tools` (migrations and one-off scripts), `runtime` (default).
FROM oven/bun:1.3.14 AS deps
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --ignore-scripts

FROM deps AS tools
COPY . .
RUN bun run db:generate

FROM oven/bun:1.3.14 AS prod-deps
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --ignore-scripts --production

FROM oven/bun:1.3.14-distroless AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=tools /app/package.json /app/tsconfig.json ./
COPY --from=tools /app/src ./src
COPY --from=tools /app/data ./data
USER 1001:1001
EXPOSE 4000
HEALTHCHECK --interval=10s --timeout=5s --start-period=20s --retries=12 \
  CMD ["/usr/local/bin/bun", "-e", "fetch('http://127.0.0.1:4000/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["src/app.ts"]
