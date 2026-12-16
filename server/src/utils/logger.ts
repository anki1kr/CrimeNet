import pino from 'pino';
import { auditContextStorage } from '../middleware/audit-context.middleware.js';
import { readEnvVar } from '../config/raw-env.js';

// The logger must work before (and even if) settings validation runs, so it reads NODE_ENV
// through the raw settings layer (after the .env files are loaded) instead of `env.ts`.
const nodeEnv = readEnvVar('NODE_ENV') ?? 'development';
const isDev = nodeEnv !== 'production';

export const logger = pino({
  level: isDev ? 'debug' : 'info',
  formatters: {
    bindings: (bindings) => {
      return { ...bindings, env: nodeEnv };
    },
    level: (label) => {
      return { level: label.toUpperCase() };
    },
  },
  timestamp: () => `,"time":"${new Date().toISOString()}","timeLocal":"${new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' })}"`,
  redact: {
    paths: [
      'password', 
      'token', 
      'secret', 
      'req.headers.cookie', 
      'req.headers.authorization', 
      'req.headers["x-internal-service-key"]', 
      'res.headers["set-cookie"]', 
      '*.pii', 
      'evidence.content'
    ],
    censor: '[REDACTED]'
  },
  transport: isDev ? {
    target: 'pino-pretty',
    options: {
      colorize: true,
      ignore: 'pid,hostname',
      translateTime: 'SYS:standard'
    }
  } : undefined,
  mixin() {
    const ctx = auditContextStorage.getStore();
    if (ctx && ctx.requestId) {
      return { requestId: ctx.requestId };
    }
    return {};
  }
});
