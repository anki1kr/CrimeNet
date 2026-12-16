import crypto from 'crypto';
import prisma from '../lib/db.js';
import { env } from '../env.js';
import { AppError } from '../types/app-error.js';
import { logger } from '../utils/logger.js';
import { RecertificationStatus, Role } from '../generated/prisma/client.js';

export type PersonnelEventType = 'transfer' | 'promotion' | 'suspension' | 'clearance_lost' | 'retirement';

export interface PersonnelEventPayload {
  userId: string;
  eventType: PersonnelEventType;
  effectiveDate: string;
  newStationId?: string;
  newRole?: string;
}

export class JmlService {
  /**
   * Validates the webhook signature using HMAC-SHA256.
   */
  public static verifyWebhookSignature(payloadStr: string, signatureHeader: string): boolean {
    const secret = env.JML_WEBHOOK_SECRET;
    if (!secret) {
      logger.warn('JML_WEBHOOK_SECRET not configured. Personnel webhooks are refused.');
      return false;
    }
    const expected = Buffer.from(crypto.createHmac('sha256', secret).update(payloadStr).digest('hex'));
    const received = Buffer.from(signatureHeader);
    return received.length === expected.length && crypto.timingSafeEqual(received, expected);
  }

  /**
   * Process a personnel event (Mover/Leaver).
   */
  public static async processPersonnelEvent(event: PersonnelEventPayload) {
    const { userId, eventType, newStationId, newRole } = event;

    logger.info(`Processing JML event ${eventType} for user ${userId}`);

    // All events imply revoking current temporary access.
    // Suspensions and retirements imply full lockdown.
    const isLeaver = eventType === 'suspension' || eventType === 'clearance_lost' || eventType === 'retirement';

    // 1. Revoke all active sessions
    await prisma.session.deleteMany({
      where: { userId },
    });

    // 2. Revoke active temporary grants (viewer tokens, break-glass)
    await prisma.viewerToken.deleteMany({
      where: { userId },
    });
    // Break glass grants expiry could be updated, but they are hard-deleted or expired? We can just set expiry to now.
    await prisma.breakGlassGrant.updateMany({
      where: { userId, expiresAt: { gt: new Date() } },
      data: { expiresAt: new Date() },
    });

    // 3. For leavers, revoke case assignments and disable the user.
    if (isLeaver) {
      await prisma.caseAssignment.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await prisma.user.update({
        where: { id: userId },
        data: {
          banned: true,
          banReason: `Automated JML event: ${eventType}`,
        },
      });
      
      // Also unregister devices
      await prisma.registeredDevice.deleteMany({
        where: { userId },
      });
    }

    // 4. For movers (transfer, promotion)
    if (eventType === 'transfer') {
      // Create a recertification campaign for the new station or specific user
      if (newStationId) {
        await prisma.user.update({
          where: { id: userId },
          data: { policeStationId: newStationId },
        });
        
        // Optionally trigger a 24h recertification campaign
        await prisma.recertificationCampaign.create({
          data: {
            name: `Transfer Recertification - User ${userId}`,
            stationId: newStationId,
            status: RecertificationStatus.PENDING,
          },
        });
      }
    }

    if (eventType === 'promotion' && newRole) {
      await prisma.user.update({
        where: { id: userId },
        data: { role: newRole as Role },
      });
    }
  }

  /**
   * Job: Disable dormant accounts.
   */
  public static async disableDormantAccounts() {
    const days = env.DORMANT_DAYS_THRESHOLD;
    const thresholdDate = new Date();
    thresholdDate.setDate(thresholdDate.getDate() - days);

    // Find users who have not logged in (no sessions created) since thresholdDate
    // This is a naive approach; a better one uses a lastLoginAt column.
    // For now, we look at the last session's createdAt.
    const activeUserIds = await prisma.session.findMany({
      where: { createdAt: { gte: thresholdDate } },
      select: { userId: true },
      distinct: ['userId'],
    }).then(res => res.map(r => r.userId));

    const dormantUsers = await prisma.user.findMany({
      where: {
        id: { notIn: activeUserIds },
        banned: false,
      },
    });

    for (const user of dormantUsers) {
      logger.info(`Disabling dormant account: ${user.id}`);
      await prisma.user.update({
        where: { id: user.id },
        data: {
          banned: true,
          banReason: `Dormant for ${days} days`,
        },
      });
    }

    return dormantUsers.length;
  }
}
