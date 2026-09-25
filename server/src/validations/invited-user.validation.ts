/**
 * Invited-user validation schemas.
 * Role values mirror the `Role` Prisma enum exactly.
 */
import { z } from 'zod';

const roleSchema = z.enum(['INSPECTOR', 'SUPERVISOR', 'ANALYST', 'FORENSIC_EXPERT', 'ADMIN', 'AUDIT_LOGGER']);

export const createInvitedUserBodySchema = z.object({
  email: z.string().email('A valid email address is required'),
  role: roleSchema,
  /**
   * Required when role is INSPECTOR or SUPERVISOR (station-scoped).
   * Optional for ANALYST, FORENSIC_EXPERT, ADMIN, AUDIT_LOGGER.
   */
  policeStationId: z.string().cuid('policeStationId must be a valid CUID').optional(),
}).superRefine((data, ctx) => {
  if ((data.role === 'INSPECTOR' || data.role === 'SUPERVISOR') && !data.policeStationId) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['policeStationId'],
      message: `policeStationId is required when role is ${data.role}`,
    });
  }
});

export type CreateInvitedUserBody = z.infer<typeof createInvitedUserBodySchema>;
