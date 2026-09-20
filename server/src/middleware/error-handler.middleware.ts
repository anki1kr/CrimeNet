import { logger } from '../utils/logger.js';
import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { flattenError, ZodError } from 'zod';
import { AppError } from '../types/app-error.js';
import { Prisma } from '../generated/prisma/client.js';
import { audit } from '../audit/audit.service.js';

export function errorHandler(
    error: unknown,
    req: Request,
    res: Response,
    _next: NextFunction,
): void {
    const requestId = req.headers['x-request-id'] || 'unknown';

    const sendError = (statusCode: number, message: string, details?: any) => {
        // If we have an audit event pending on the request, log it as DENIED or ERROR
        const auditEvent = (req as any).auditEvent;
        if (auditEvent) {
            const outcome = (statusCode === 401 || statusCode === 403) ? ('DENIED' as const) : ('ERROR' as const);
            const isRead = ['READ', 'GRAPH_QUERY', 'NL_QUERY', 'FACE_MATCH_QUERY', 'SEARCH', 'RAG_QUERY', 'FACE_SEARCH', 'CASE_EXPORT', 'EXPORT'].includes(auditEvent.action);
            
            const eventPayload = {
                action: auditEvent.action,
                actorType: 'USER' as any,
                outcome,
                userId: (req as any).session?.user?.id,
                caseId: auditEvent.caseId,
                resourceType: auditEvent.resourceType,
                resourceId: auditEvent.resourceId,
                metadata: { error: message, details }
            };

            // Don't wait for it since we're in error handler, but it will be logged.
            if (isRead) {
                audit.recordRead(eventPayload).catch(() => {});
            } else {
                audit.record(eventPayload).catch(() => {});
            }
        }

        res.status(statusCode).json({
            success: false,
            message,
            requestId,
            ...(details !== undefined && { details }),
        });
    };

    if (error instanceof AppError) {
        sendError(error.statusCode, error.message, error.details);
        return;
    }

    if (error instanceof ZodError) {
        sendError(400, 'Validation failed', flattenError(error).fieldErrors);
        return;
    }

    if (error instanceof multer.MulterError) {
        sendError(400, error.message);
        return;
    }

    if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2002') {
            sendError(409, 'Conflict: Unique constraint failed');
            return;
        }
        if (error.code === 'P2025') {
            sendError(404, 'Not found: Record does not exist');
            return;
        }
        if (error.code === 'P2003') {
            sendError(409, 'Conflict: Foreign key constraint failed');
            return;
        }
    }

    logger.error(error, `[errorHandler][${requestId}] Unhandled error:`);
    sendError(500, 'Internal server error');
}
