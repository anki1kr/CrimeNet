import type { Request, Response, NextFunction } from 'express';
import { AppError } from '../types/app-error.js';
import { getSecret } from './key-management.client.js';

/**
 * Simulates an mTLS/reverse-proxy gateway check for external integration feeds (CDR, Bank).
 */
export function requireGatewayToken(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(AppError.unauthorized(401, 'Gateway authentication required'));
  }

  const token = authHeader.split(' ')[1];
  const expectedToken = getSecret('GATEWAY_SECRET_TOKEN');

  if (token !== expectedToken) {
    return next(AppError.forbidden(403, 'Invalid gateway token'));
  }

  next();
}
