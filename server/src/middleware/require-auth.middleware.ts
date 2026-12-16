import type { NextFunction, Request, Response } from "express";
import { fromNodeHeaders } from "better-auth/node";
import { auth } from "../lib/auth.js";
import type { Session } from "../lib/session.js";
import { allowUser } from "./perimeter.middleware.js";

declare module "express-serve-static-core" {
    interface Request {
        session: Session;
    }
}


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
    
    // Idle timeout
    const idleMs = Date.now() - new Date(session.session.updatedAt).getTime();
    if (idleMs > env.SESSION_IDLE_MINUTES * 60 * 1000) {
        res.status(401).json({ error: 'SESSION_IDLE_TIMEOUT', message: 'Session expired due to inactivity.' });
        return;
    }

    // MFA check
    if (env.REQUIRE_MFA && !req.path.startsWith('/api/auth') && req.path !== '/api/me') {
        const anySession = session.session as any;
        const anyUser = session.user as any;
        if (anyUser.twoFactorEnabled && !anySession.twoFactorVerified) {
            res.status(403).json({ error: 'MFA_REQUIRED', message: 'Multi-factor authentication is required.' });
            return;
        }
    }

    next();
}