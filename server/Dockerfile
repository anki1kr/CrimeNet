FROM oven/bun:1.3.14 AS builder
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .
RUN bun run db:generate
RUN bun build ./src/index.ts --target=bun --outfile=dist/index.js

FROM oven/bun:1.3.14-distroless AS runner
WORKDIR /app
COPY --from=builder /app/package.json ./
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/src/generated ./src/generated
COPY --from=builder /app/prisma ./prisma
USER 1001:1001
ENV NODE_ENV=production
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 CMD ["bun", "run", "dist/index.js", "--healthcheck"]
CMD ["bun", "run", "dist/index.js"]