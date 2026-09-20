import express from 'express';
import cors from 'cors';
import { toNodeHandler } from 'better-auth/node';
import { auth } from './lib/auth.js';
import { env } from './env.js';
import { inngest } from './inngest/client.js';
import { functions } from './inngest/index.js';
import { serve } from 'inngest/express';
import { errorHandler } from './middleware/error-handler.middleware.js';
import { registerRoutes } from './routes/index.js';
import rateLimit from 'express-rate-limit';

const app = express();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 100, // 100 requests per 15 minutes
  message: 'Too many auth requests from this IP, please try again later.',
});

// Better Auth handles its own body-parsing internally; mount it before
// express.json({ limit: '1mb' }) so multipart/form-data auth callbacks aren't consumed twice.
app.use('/api/auth', authLimiter);
app.all('/api/auth/{*any}', toNodeHandler(auth));

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

app.use(
  cors({
    credentials: true,
    origin: env.CLIENT_URL,
  }),
);

app.use('/api/inngest', serve({ client: inngest, functions }));

// All feature routes + /healthz are registered here.
// The inline GET /health stub has been replaced by routes/health.routes.ts.
registerRoutes(app);

app.use(errorHandler);

const server = app.listen(env.PORT, () => {
  console.log(`CrimeNet server listening on PORT ${env.PORT}`);
});

async function shutdown(signal: string) {
  console.log(`Received ${signal}, shutting down gracefully...`);
  server.close(async () => {
    console.log('HTTP server closed.');
    const { default: prisma } = await import('./lib/db.js');
    await prisma.$disconnect();
    console.log('Prisma disconnected.');
    
    const { default: neo4jDriver } = await import('./graph/neo4j.client.js');
    await neo4jDriver.close();
    console.log('Neo4j disconnected.');
    
    process.exit(0);
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
