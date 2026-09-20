import type { Request, Response, NextFunction } from 'express';
import { env } from '../env.js';
import { AppError } from '../types/app-error.js';
import { RateLimiterMemory } from 'rate-limiter-flexible';

// Global rate limiter: 300 requests per 15 minutes per IP
export const globalLimiter = new RateLimiterMemory({
  points: 300,
  duration: 15 * 60,
});

// Stricter limiter for LLM/Face/Export: 50 requests per 15 minutes per user
export const sensitiveLimiter = new RateLimiterMemory({
  points: 50,
  duration: 15 * 60,
});

// Lockout: 5 failed logins per 15 minutes per IP
export const loginFailedLimiter = new RateLimiterMemory({
  points: 5,
  duration: 15 * 60,
  blockDuration: 15 * 60, // Block for 15 minutes
});

export async function rateLimitGlobal(req: Request, res: Response, next: NextFunction) {
  try {
    await globalLimiter.consume(req.ip || 'unknown');
    next();
  } catch (rejRes) {
    res.status(429).json({ error: 'TOO_MANY_REQUESTS', message: 'Global rate limit exceeded.' });
  }
}

export async function rateLimitSensitive(req: Request, res: Response, next: NextFunction) {
  const session = (req as any).session;
  const key = session?.user?.id || req.ip || 'unknown';
  try {
    await sensitiveLimiter.consume(key);
    next();
  } catch (rejRes) {
    res.status(429).json({ error: 'TOO_MANY_REQUESTS', message: 'Sensitive endpoint rate limit exceeded.' });
  }
}

export function validateOrigin(req: Request, res: Response, next: NextFunction) {
  // Enforce Sec-Fetch-Site for cross-site requests if available
  const secFetchSite = req.headers['sec-fetch-site'];
  if (secFetchSite === 'cross-site') {
    // Only allow CORS origins
    const origin = req.headers.origin;
    if (origin && !env.CORS_ORIGINS.split(',').map((o) => o.trim()).includes(origin)) {
      return res.status(403).json({ error: 'FORBIDDEN', message: 'Invalid origin.' });
    }
  }

  next();
}
