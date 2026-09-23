import type { Request, Response } from 'express';
import { AppResponse } from '../types/app-response.js';
import { AppError } from '../types/app-error.js';
import { logUnmaskAction } from './sensitivity.service.js';
import { z } from 'zod';
import prisma from '../lib/db.js';

const UnmaskRequestSchema = z.object({
  personId: z.string().cuid(),
  personCaseId: z.string().cuid(),
  reason: z.string().min(10),
  authorisation: z.string().optional(),
});

export const unmaskController = {
  async unmaskPerson(req: Request, res: Response) {
    const opts = UnmaskRequestSchema.parse(req.body);
    const session = (req as any).session || {};
    const userId = session.user?.id;

    if (!userId) {
      throw AppError.unauthorized(401, 'User not authenticated');
    }

    // Verify PersonCase exists
    const personCase = await prisma.personCase.findUnique({
      where: { id: opts.personCaseId },
      include: { person: true }
    });

    if (!personCase || personCase.personId !== opts.personId) {
      throw AppError.notFound(404, 'PersonCase not found');
    }

    await logUnmaskAction(
      opts.personId,
      opts.personCaseId,
      userId,
      opts.reason,
      opts.authorisation
    );

    // Save authorization in session
    if (!session.unmaskedPersonIds) {
      session.unmaskedPersonIds = [];
    }
    if (!session.unmaskedPersonIds.includes(opts.personId)) {
      session.unmaskedPersonIds.push(opts.personId);
    }

    // Return the unmasked person data
    // It won't be masked because the ID is now in unmaskedPersonIds
    return AppResponse.ok(res, 'Person unmasked successfully', personCase.person);
  }
};
