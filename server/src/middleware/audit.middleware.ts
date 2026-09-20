import type { Request, Response, NextFunction, RequestHandler } from 'express';
import { audit } from '../audit/audit.service.js';
import type { AuditAction, ActorType } from '../generated/prisma/client.js';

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

      const isRead = ['READ', 'GRAPH_QUERY', 'NL_QUERY', 'FACE_MATCH_QUERY', 'SEARCH', 'RAG_QUERY', 'FACE_SEARCH', 'CASE_EXPORT', 'EXPORT'].includes(action);

      if (isRead) {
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
      }

      next();
    } catch (e) {
      next(e);
    }
  };

  (mw as any).__auditAction = action;
  return mw;
}