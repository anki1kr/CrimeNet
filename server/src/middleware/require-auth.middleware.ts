import type { NextFunction, Request, Response } from "express";
import { fromNodeHeaders } from "better-auth/node";
import { auth } from "../lib/auth.js";
import type { Session } from "../lib/session.js";
import { allowUser } from "./perimeter.middleware.js";
import prisma from "../lib/db.js";
import { logger } from "../utils/logger.js";
import { recordDenial } from "../audit/denial.js";

declare module "express-serve-static-core" {
    interface Request {
        session: Session;
    }
}

/** Activity is written at most this often, to spare the database a write on every request. */
const TOUCH_AFTER_MS = 60_000;

export async function requireAuth(
    req: Request,
    res: Response,
    next: NextFunction,
): Promise<void> {
    const session = await auth.api.getSession({
        headers: fromNodeHeaders(req.headers),
    });

    if (!session?.user) {
        res.status(401).json({ error: "Unauthorized" });
        return;
    }

    req.session = session;
    if (!(await allowUser(session.user.id, res))) return;

    const { env } = await import('../env.js');
    
    // Idle timeout and absolute lifetime. A missing time gives NaN, which passes neither check.
    const now = Date.now();
    const ageMs = now - new Date(session.session.createdAt).getTime();
    const idleMs = now - new Date(session.session.updatedAt).getTime();
    const tooOld = !(ageMs <= env.SESSION_MAX_HOURS * 60 * 60 * 1000);
    const idle = !(idleMs <= env.SESSION_IDLE_MINUTES * 60 * 1000);
    const sessionRow = { where: { id: session.session.id } };
    if (tooOld || idle) {
        // Deleted so that the sign-in endpoints refuse it as well.
        await prisma.session.deleteMany(sessionRow).catch((err) => logger.error(err, '[auth] an ended session was not deleted'));
        res.status(401).json(
            tooOld
                ? { error: 'SESSION_EXPIRED', message: 'Session has reached its maximum length. Sign in again.' }
                : { error: 'SESSION_IDLE_TIMEOUT', message: 'Session expired due to inactivity.' },
        );
        return;
    }
    if (idleMs > TOUCH_AFTER_MS) {
        await prisma.session.updateMany({ ...sessionRow, data: { updatedAt: new Date(now) } });
    }

    // MFA check
    if (env.REQUIRE_MFA && !req.path.startsWith('/api/auth') && req.path !== '/api/me') {
        const anySession = session.session as any;
        const anyUser = session.user as any;
        if (anyUser.twoFactorEnabled && !anySession.twoFactorVerified) {
            await recordDenial(req, { resourceType: 'mfa', attempted: 'second-factor' });
            res.status(403).json({ error: 'MFA_REQUIRED', message: 'Multi-factor authentication is required.' });
            return;
        }
    }

    next();
}