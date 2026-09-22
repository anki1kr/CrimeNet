import { verifyWarrantOnLedger } from './ledger-client.service.js';
import { AppError } from '../types/app-error.js';
import { logAuditAction } from '../audit/audit.service.js';

/**
 * Verify that the requesting user has an active, non-expired, ledger-proven
 * warrant for the requested resource on the given case.
 *
 * Throws AppError 403 if the warrant check fails.
 * Result is cached for 60 s via the ledger client.
 */
export async function requireWarrantAccess(
  caseId: string,
  resource: string,
  userId: string,
  requestId = 'system',
): Promise<void> {
  let result: { hasAccess: boolean; reason?: string };
  try {
    result = await verifyWarrantOnLedger(caseId, resource, userId);
  } catch (err: any) {
    // Ledger service unreachable — fail closed (deny access)
    throw AppError.forbidden(
      403,
      `Warrant verification unavailable for ${resource} on case ${caseId}. ` +
      `Contact your supervisor. (err: ${err.message})`,
    );
  }

  if (!result.hasAccess) {
    await logAuditAction({
      actorType: 'USER',
      userId,
      action: 'PERMISSION_DENIED',
      outcome: 'DENIED',
      requestId,
      resourceType: 'warrant',
      resourceId: caseId,
      metadata: { resource, reason: result.reason },
    }).catch(() => {});
    throw AppError.forbidden(
      403,
      `No active warrant for ${resource} on case ${caseId}. ` +
      `Reason: ${result.reason ?? 'not granted'}`,
    );
  }
}