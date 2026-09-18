FROM oven/bun:1-alpine as builder
WORKDIR /app
COPY package.json bun.lockb* ./
RUN bun install --frozen-lockfile
COPY . .

FROM oven/bun:1-alpine
WORKDIR /app
COPY --from=builder /app /app
EXPOSE 3002
CMD ["bun", "run", "index.ts"]
