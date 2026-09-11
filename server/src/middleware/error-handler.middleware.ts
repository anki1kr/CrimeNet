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
export function errorHandler(
    error: unknown,
    _req: Request,
    res: Response,
    _next: NextFunction,
): void {
    if (error instanceof AppError) {
        res.status(error.statusCode).json({
            success: false,
            message: error.message,
            ...(error.details !== undefined && { details: error.details }),
        });
        return;
    }

    if (error instanceof ZodError) {
        res.status(400).json({
            success: false,
            message: 'Validation failed',
            details: flattenError(error).fieldErrors,
        });
        return;
    }

    if (error instanceof multer.MulterError) {
        res.status(400).json({
            success: false,
            message: error.message,
        });
        return;
    }

    console.error('[errorHandler] Unhandled error:', error);
    res.status(500).json({
        success: false,
        message: 'Internal server error',
    });
}
