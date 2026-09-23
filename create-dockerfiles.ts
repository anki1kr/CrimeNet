import * as fs from 'fs';
import * as path from 'path';

const serverDockerfile = `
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
`;

const clientDockerfile = `
FROM oven/bun:1.3.14 AS builder
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .
RUN bun run build

FROM oven/bun:1.3.14-distroless AS runner
WORKDIR /app
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
USER 1001:1001
ENV NODE_ENV=production
ENV PORT=3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 CMD ["bun", "run", "server.js", "--healthcheck"]
CMD ["bun", "run", "server.js"]
`;

const pythonDockerfile = `
FROM python:3.11-slim AS builder
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

FROM python:3.11-slim AS runner
WORKDIR /app
COPY --from=builder /usr/local/lib/python3.11/site-packages /usr/local/lib/python3.11/site-packages
COPY --from=builder /usr/local/bin /usr/local/bin
COPY . .
# Add weights here if necessary (placeholder)
USER 1001:1001
ENV PYTHONUNBUFFERED=1
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 CMD ["python", "-c", "import urllib.request; urllib.request.urlopen('http://localhost:8000/health')"]
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
`;

const ledgerDockerfile = `
FROM node:20-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
COPY --from=builder /app/package.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
USER node
ENV NODE_ENV=production
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 CMD ["node", "dist/index.js", "--healthcheck"]
CMD ["node", "dist/index.js"]
`;

fs.writeFileSync('server/Dockerfile', serverDockerfile.trim());
fs.writeFileSync('client/Dockerfile', clientDockerfile.trim());
fs.writeFileSync('ner-service/Dockerfile', pythonDockerfile.trim());
fs.writeFileSync('face-recognition-service/Dockerfile', pythonDockerfile.trim());
fs.writeFileSync('document-analysis-service/Dockerfile', pythonDockerfile.trim());
fs.writeFileSync('ledger-service/Dockerfile', ledgerDockerfile.trim());

// Dockerignores
const dockerignore = `
node_modules
.git
.env
dist
.next
__pycache__
*.pyc
`;

fs.writeFileSync('server/.dockerignore', dockerignore.trim());
fs.writeFileSync('client/.dockerignore', dockerignore.trim());
fs.writeFileSync('ner-service/.dockerignore', dockerignore.trim());
fs.writeFileSync('face-recognition-service/.dockerignore', dockerignore.trim());
fs.writeFileSync('document-analysis-service/.dockerignore', dockerignore.trim());
fs.writeFileSync('ledger-service/.dockerignore', dockerignore.trim());

console.log('Dockerfiles created');

