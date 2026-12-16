import type { Request, Response, NextFunction, RequestHandler } from 'express';
import { audit } from '../audit/audit.service.js';
import { isReadAction } from '../audit/read-actions.js';
import { auditContextStorage } from './audit-context.middleware.js';
import { logger } from '../utils/logger.js';
import type { AuditAction, ActorType } from '../generated/prisma/client.js';

interface RouteEvent {
  action: AuditAction;
  resourceType: string;
  resourceId?: string;
  caseId?: string;
}

/**
 * A change that went through is recorded once. Handlers that write their own, fuller entry are left
 * to it; the rest used to leave no trace at all unless they failed.
 */
function recordWhenDone(req: Request, res: Response, event: RouteEvent): void {
  const context = auditContextStorage.getStore();
  res.once('finish', () => {
    if (res.statusCode >= 400 || context?.writeRecorded) return;
    const id = typeof req.params.id === 'string' ? req.params.id : undefined;
    const write = () =>
      audit.record({
        ...event,
        resourceId: event.resourceId ?? id,
        caseId: event.caseId ?? (event.resourceType === 'case' ? id : undefined),
        actorType: 'USER',
        outcome: 'SUCCESS',
        userId: (req as any).session?.user?.id,
        metadata: { method: req.method, route: `${req.baseUrl}${req.route?.path ?? ''}` },
      });
    const done = context ? auditContextStorage.run(context, write) : write();
    done.catch((err) => logger.error(err, '[audit] A completed change could not be recorded'));
  });
}

export function withAudit(
  action: AuditAction,
  resourceTypeResolver: string | ((req: Request) => string),
  resourceIdResolver?: string | ((req: Request) => string | undefined)
) {
  const mw: RequestHandler = (req, res, next) => {
    try {
      const resourceType = typeof resourceTypeResolver === 'function' ? resourceTypeResolver(req) : resourceTypeResolver;
      const resourceId = resourceIdResolver 
        ? (typeof resourceIdResolver === 'function' ? resourceIdResolver(req) : resourceIdResolver)
        : undefined;

      const caseId = req.params.caseId || req.body?.caseId || req.query?.caseId || undefined;

      // Attach to request so error handler can read it
      (req as any).auditEvent = {
        action,
        resourceType,
        resourceId,
        caseId
      };

      if (isReadAction(action)) {
        // Log the read immediately
        audit.recordRead({
          action,
          actorType: 'USER',
          outcome: 'SUCCESS',
          userId: (req as any).session?.user?.id,
          caseId,
          resourceType,
          resourceId
        }).catch(() => {});
      } else {
        recordWhenDone(req, res, { action, resourceType, resourceId, caseId });
      }

      next();
    } catch (e) {
      next(e);
    }
  };

  (mw as any).__auditAction = action;
  return mw;
}