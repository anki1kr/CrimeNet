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

// Input schemas for the API
export const createCaseBodySchema = z.object({
  firNumber: z.string().trim().min(1, 'FIR number is required'),
  policeStationId: z.string().cuid('Valid policeStationId is required'),
  offenseType: z.string().trim().min(1, 'Offense type is required'),
  narrative: z.string().trim().min(1, 'Narrative is required'),
  status: caseStatusSchema.optional().default('OPEN'),
  latitude: z.number().optional().nullable(),
  longitude: z.number().optional().nullable(),
});
export type CreateCaseBody = z.infer<typeof createCaseBodySchema>;

export const updateCaseBodySchema = createCaseBodySchema.partial();
export type UpdateCaseBody = z.infer<typeof updateCaseBodySchema>;
