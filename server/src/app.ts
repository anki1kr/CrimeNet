import express from 'express';
import cors from 'cors';
import { toNodeHandler } from 'better-auth/node';
import { auth } from './lib/auth.js';
import 'dotenv/config';
import { inngest } from './inngest/client.js';
import { functions } from './inngest/index.js';
import { serve } from 'inngest/express';
import { errorHandler } from './middleware/error-handler.middleware.js';
import { registerRoutes } from './routes/index.js';

const app = express();
const PORT = process.env.PORT ?? 4000;

app.all('/api/auth/{*any}', toNodeHandler(auth));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(
  cors({
    credentials: true,
    origin: process.env.CLIENT_URL ?? '*',
  }),
);

app.use('/api/inngest', serve({ client: inngest, functions }));

app.get('/health', (_req, res) => {
  res.status(200).json({ health: 'ok' });
});

registerRoutes(app);

app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`CrimeNet server listening on PORT ${PORT}`);
});