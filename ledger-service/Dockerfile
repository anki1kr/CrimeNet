FROM oven/bun:1.3.14 AS builder
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .
RUN bun build ./index.ts --target=bun --outfile=dist/index.js

FROM oven/bun:1.3.14-distroless AS runner
WORKDIR /app
COPY --from=builder /app/package.json ./
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/migrations ./migrations
USER 1001:1001
ENV NODE_ENV=production
CMD ["bun", "run", "dist/index.js"]