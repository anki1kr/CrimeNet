import type { Request, Response, NextFunction } from 'express';
import { env } from '../env.js';
import { recordDenial } from '../audit/denial.js';

export async function requireStepUpMfa(req: Request, res: Response, next: NextFunction) {
  if (!env.REQUIRE_MFA) {
    return next();
  }

  if (!req.session) {
    return res.status(401).json({ error: 'UNAUTHORIZED', message: 'Not authenticated.' });
  }

  const session = (req.session as any).session;
  const user = (req.session as any).user;

  if (user.twoFactorEnabled) {
    if (!session.twoFactorVerified) {
      await recordDenial(req, { resourceType: 'mfa', attempted: 'second-factor' });
      return res.status(403).json({ error: 'MFA_REQUIRED', message: 'Multi-factor authentication is required.' });
    }

    const ageMs = Date.now() - new Date(session.updatedAt).getTime();
    if (ageMs > 10 * 60 * 1000) {
      await recordDenial(req, { resourceType: 'mfa', attempted: 'step-up' });
      return res.status(403).json({ error: 'STEP_UP_REQUIRED', message: 'Please re-verify your identity.' });
    }
  }

  next();
}
