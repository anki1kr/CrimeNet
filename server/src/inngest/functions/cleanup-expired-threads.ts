/**
 * Inngest function: cleanup expired ChatThread rows.
 *
 * Runs daily to delete ChatThread rows whose expiresAt has passed.
 * This keeps the chat_thread table lean and prevents unbounded growth.
 */

import { inngest } from '../client.js';
import prisma from '../../lib/db.js';
import { logger } from '../../utils/logger.js';

export const cleanupExpiredThreads = inngest.createFunction(
  { 
    id: 'cleanup-expired-threads', 
    name: 'Cleanup Expired Chat Threads',
    triggers: [{ cron: '0 2 * * *' }] // daily at 02:00 UTC
  },
  async ({ step }: { step: any }) => {
    const deleted: number = await step.run('delete-expired-threads', async () => {
      const result = await prisma.chatThread.deleteMany({
        where: { expiresAt: { lt: new Date() } },
      });
      return result.count;
    });

    logger.info({ deleted }, '[cleanup-expired-threads] Deleted expired ChatThread rows.');
    return { deleted };
  },
);
