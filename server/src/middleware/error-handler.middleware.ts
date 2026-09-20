import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { flattenError, ZodError } from 'zod';
import { AppError } from '../types/app-error.js';

/**
 * Global Express error-handling middleware.
 *
 * Must be registered **last** in app.ts (after all routes) because Express
 * identifies error handlers by their 4-argument signature.
 *
 * Handled cases (in priority order):
 *  1. `AppError`       — operational errors thrown with AppError.xxx() factory methods
 *  2. `ZodError`       — request-body / param validation failures
 *  3. `MulterError`    — file-upload constraint violations
 *  4. Generic `Error`  — unhandled runtime exceptions → 500
 */
import { Prisma } from '../generated/prisma/client.js';

/**
 * Global Express error-handling middleware.
 *
 * Must be registered **last** in app.ts (after all routes) because Express
 * identifies error handlers by their 4-argument signature.
 */
export function errorHandler(
    error: unknown,
    req: Request,
    res: Response,
    _next: NextFunction,
): void {
    const requestId = req.headers['x-request-id'] || 'unknown';

    const sendError = (statusCode: number, message: string, details?: any) => {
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

    console.error(`[errorHandler][${requestId}] Unhandled error:`, error);
    sendError(500, 'Internal server error');
}
