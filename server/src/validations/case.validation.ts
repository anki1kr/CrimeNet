import { z } from 'zod';

// Mirroring the Prisma CaseStatus enum
export const caseStatusSchema = z.enum([
  'OPEN',
  'UNDER_INVESTIGATION',
  'CLOSED',
  'ARCHIVED',
]);
export type CaseStatus = z.infer<typeof caseStatusSchema>;

// Mirroring the full Prisma Case model
export const caseSchema = z.object({
  id: z.string().cuid(),
  firNumber: z.string(),
  policeStationId: z.string().cuid(),
  offenseType: z.string(),
  narrative: z.string(),
  status: caseStatusSchema,
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
});
export type Case = z.infer<typeof caseSchema>;

// Base input schema for the API without defaults
export const baseCaseBodySchema = z.object({
  firNumber: z.string().trim().min(1, 'FIR number is required'),
  firYear: z.number().int().min(1900).max(2100),
  policeStationId: z.string().cuid('Valid policeStationId is required'),
  offenseType: z.string().trim().min(1, 'Offense type is required'),
  narrative: z.string().trim().min(1, 'Narrative is required').max(200000, 'Narrative too long'),
  status: caseStatusSchema,
  latitude: z.number().min(-90).max(90).nullable(),
  longitude: z.number().min(-180).max(180).nullable(),
  occurredAt: z.coerce.date(),
  registeredAt: z.coerce.date(),
});

export const createCaseBodySchema = baseCaseBodySchema.extend({
  status: caseStatusSchema.optional().default('OPEN'),
  latitude: baseCaseBodySchema.shape.latitude.optional(),
  longitude: baseCaseBodySchema.shape.longitude.optional(),
});
export type CreateCaseBody = z.infer<typeof createCaseBodySchema>;

export const updateCaseBodySchema = baseCaseBodySchema.partial();
export type UpdateCaseBody = z.infer<typeof updateCaseBodySchema>;
