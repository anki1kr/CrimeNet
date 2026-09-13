/**
 * Invited-user validation schemas.
 *
 * Used by invited-user.controller.ts for request body validation.
 * Role values mirror the `Role` Prisma enum.
 */

import { z } from 'zod';

// Mirrors schema.prisma Role enum exactly.
const roleSchema = z.enum(['INSPECTOR', 'ADMIN', 'AUDIT_LOGGER']);

export const createInvitedUserBodySchema = z.object({
  email: z.string().email('A valid email address is required'),
  role: roleSchema,
  /**
   * Required when role is INSPECTOR (station-scoped), optional for ADMIN and
   * AUDIT_LOGGER (cross-station by default).
   */
  policeStationId: z.string().cuid('policeStationId must be a valid CUID').optional(),
}).superRefine((data, ctx) => {
  if (data.role === 'INSPECTOR' && !data.policeStationId) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['policeStationId'],
      message: 'policeStationId is required when role is INSPECTOR',
    });
  }
});

export type CreateInvitedUserBody = z.infer<typeof createInvitedUserBodySchema>;
