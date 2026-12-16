import { eventType } from 'inngest';
import { z } from 'zod';

export const evidenceReceived = eventType('evidence.received', {
    schema: z.object({
        evidenceFileId: z.string(),
        caseId: z.string(),
        storageKey: z.string(),
        mimeType: z.string(),
        fileName: z.string(),
        origin: z.string().optional(),
        /** Set each time the file is queued. */
        runId: z.string(),
        // Support older properties optionally if needed, but the new intake passes the above
    }),
});