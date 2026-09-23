import prisma from '../lib/db.js';
import { audit } from '../audit/audit.service.js';

export async function logUnmaskAction(
  personId: string,
  personCaseId: string,
  userId: string,
  reason: string,
  authorisation?: string
) {
  const unmaskLog = await prisma.personUnmaskLog.create({
    data: {
      personCaseId,
      unmaskedById: userId,
      unmaskReason: reason,
      authorisation,
    }
  });

  await audit.record({
    action: 'UNMASK_PERSON',
    actorType: 'USER',
    userId,
    resourceType: 'Person',
    resourceId: personId,
    outcome: 'SUCCESS',
    metadata: { reason, authorisation }
  });

  return unmaskLog;
}
