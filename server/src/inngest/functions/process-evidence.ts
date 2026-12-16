import { inngest } from '../client.js';
import * as types from '../types.js';
import { documentPipeline } from '../pipelines/document.pipeline.js';
import { tabularPipeline } from '../pipelines/tabular.pipeline.js';
import { imagePipeline } from '../pipelines/image.pipeline.js';
import prisma from '../../lib/db.js';
import { logger } from '../../utils/logger.js';
import { AppError } from '../../types/app-error.js';

export const processEvidence = inngest.createFunction(
  {
    id: 'process-evidence',
    retries: 3,
    concurrency: {
      limit: 5,
      key: 'event.data.caseId',
    },
    // One run per queueing, so that asking for a file to be read again is not dropped.
    idempotency: 'event.data.evidenceFileId + "-" + event.data.runId',
    triggers: [{ event: types.evidenceReceived }],
    onFailure: async ({ event, error }) => {
      // Mark as failed in DB
      try {
        const evidenceFileId = event.data.event.data.evidenceFileId; // onFailure wraps original event
        await prisma.evidenceFile.update({
          where: { id: evidenceFileId },
          data: { processingStatus: 'FAILED' }
        });
        
        await prisma.evidenceStageLog.create({
          data: {
            evidenceFileId,
            stage: 'FAILED',
            status: 'ERROR',
            startedAt: new Date(),
            finishedAt: new Date(),
            error: error.message
          }
        });
        logger.error({ evidenceFileId, error: error.message }, 'Evidence processing failed completely');
      } catch (err) {
        logger.error({ err }, 'Failed to mark evidence as FAILED in onFailure hook');
      }
    }
  },
  async ({ event, step }) => {
    const { evidenceFileId, caseId, storageKey, mimeType, fileName } = event.data;

    await step.run('mark-processing', async () => {
      await prisma.evidenceFile.update({
        where: { id: evidenceFileId },
        data: { processingStatus: 'PROCESSING' }
      });
      await prisma.evidenceStageLog.create({
        data: {
          evidenceFileId,
          stage: 'INIT',
          status: 'COMPLETED',
          startedAt: new Date(),
          finishedAt: new Date()
        }
      });
    });

    const isImage = mimeType.startsWith('image/');
    const isTabular = mimeType === 'text/csv' || mimeType === 'application/vnd.ms-excel' || mimeType === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

    if (isImage) {
      await imagePipeline({ event, step });
    } else if (isTabular) {
      await tabularPipeline({ event, step });
    } else {
      // Fallback to document pipeline (PDFs, plain text, docx)
      await documentPipeline({ event, step });
    }

    await step.run('mark-completed', async () => {
      // A table holds no case data until an officer has imported its rows.
      // A reader that was unsure of the text has already asked for a review; that stands.
      const file = await prisma.evidenceFile.findUnique({
        where: { id: evidenceFileId },
        select: { importSummary: true, processingStatus: true }
      });
      const unimported = isTabular && !file?.importSummary;
      const processingStatus: 'COMPLETED' | 'NEEDS_REVIEW' =
        unimported || file?.processingStatus === 'NEEDS_REVIEW' ? 'NEEDS_REVIEW' : 'COMPLETED';
      await prisma.evidenceFile.update({
        where: { id: evidenceFileId },
        data: { processingStatus }
      });
      await prisma.evidenceStageLog.create({
        data: {
          evidenceFileId,
          stage: 'COMPLETE',
          status: 'COMPLETED',
          startedAt: new Date(),
          finishedAt: new Date()
        }
      });
    });

    return { success: true };
  }
);
