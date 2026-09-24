import { describe, it, expect, mock, beforeEach } from 'bun:test';
import { JmlService } from './jml.service.js';
import prisma from '../lib/db.js';

describe('JmlService', () => {
  beforeEach(() => {
    prisma.session.deleteMany = mock().mockResolvedValue({ count: 1 });
    (prisma as any).viewerToken = { deleteMany: mock().mockResolvedValue({ count: 1 }) } as any;
    prisma.breakGlassGrant.updateMany = mock().mockResolvedValue({ count: 1 });
    prisma.caseAssignment.updateMany = mock().mockResolvedValue({ count: 1 });
    prisma.user.update = mock().mockResolvedValue({});
    prisma.registeredDevice.deleteMany = mock().mockResolvedValue({ count: 1 });
    prisma.recertificationCampaign.create = mock().mockResolvedValue({});
  });

  it('revokes access and suspends user on suspension event', async () => {
    await JmlService.processPersonnelEvent({
      userId: 'u1',
      eventType: 'suspension',
      effectiveDate: new Date().toISOString(),
    });

    expect(prisma.session.deleteMany).toHaveBeenCalledWith({ where: { userId: 'u1' } });
    expect(prisma.caseAssignment.updateMany).toHaveBeenCalled();
    expect(prisma.user.update).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'u1' },
      data: expect.objectContaining({ banned: true }),
    }));
  });

  it('handles transfer by revoking temporary access and starting recert', async () => {
    await JmlService.processPersonnelEvent({
      userId: 'u2',
      eventType: 'transfer',
      effectiveDate: new Date().toISOString(),
      newStationId: 's2',
    });

    expect(prisma.session.deleteMany).toHaveBeenCalledWith({ where: { userId: 'u2' } });
    // Should NOT be banned
    expect(prisma.user.update).not.toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ banned: true }),
    }));
    // Should start recertification
    expect(prisma.recertificationCampaign.create).toHaveBeenCalled();
  });
});
