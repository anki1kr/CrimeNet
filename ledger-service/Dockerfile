FROM oven/bun:1.3.14 AS deps
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --ignore-scripts --production
RUN mkdir -p /keys && chown 1001:1001 /keys

FROM oven/bun:1.3.14-distroless AS runtime
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps --chown=1001:1001 /keys /keys
COPY package.json tsconfig.json index.ts ./
COPY src ./src
COPY migrations ./migrations
USER 1001:1001
EXPOSE 3002
HEALTHCHECK --interval=10s --timeout=5s --start-period=10s --retries=12 \
  CMD ["/usr/local/bin/bun", "-e", "fetch('http://127.0.0.1:3002/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["index.ts"]
