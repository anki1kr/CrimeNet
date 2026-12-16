FROM oven/bun:1.3.14 AS builder
WORKDIR /app
COPY package.json bun.lock ./
# Retried: extracting the large `next` tarball fails now and then inside a build container.
RUN --mount=type=cache,target=/root/.bun/install/cache \
    bun install --frozen-lockfile --ignore-scripts || bun install --frozen-lockfile --ignore-scripts --force
COPY . .
# Next.js writes the rewrite target into the build, so it is a build argument.
ARG BACKEND_URL=http://server:4000
ARG NEXT_PUBLIC_APP_URL=http://localhost:3000
ARG NEXT_PUBLIC_APP_ENV
ARG NEXT_PUBLIC_MAP_TILES_URL
ARG NEXT_PUBLIC_MAP_STYLE
ENV BACKEND_URL=$BACKEND_URL NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL NEXT_PUBLIC_APP_ENV=$NEXT_PUBLIC_APP_ENV \
    NEXT_PUBLIC_MAP_TILES_URL=$NEXT_PUBLIC_MAP_TILES_URL NEXT_PUBLIC_MAP_STYLE=$NEXT_PUBLIC_MAP_STYLE \
    NEXT_TELEMETRY_DISABLED=1
RUN bun run build

FROM oven/bun:1.3.14-distroless AS runtime
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0 NEXT_TELEMETRY_DISABLED=1
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
USER 1001:1001
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=5s --start-period=10s --retries=12 \
  CMD ["/usr/local/bin/bun", "-e", "fetch('http://127.0.0.1:3000/').then(r=>process.exit(r.status<500?0:1)).catch(()=>process.exit(1))"]
CMD ["server.js"]
