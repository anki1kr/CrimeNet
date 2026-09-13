import { verifyWarrantOnLedger } from './ledger-client.service.js';
import { AppError } from '../types/app-error.js';

export async function requireWarrantAccess(caseId: string, resource: string, userId: string): Promise<void> {
  const hasAccess = await verifyWarrantOnLedger(caseId, resource, userId);
  
  if (!hasAccess) {
    throw AppError.forbidden(403, `Blockchain Warrant Enforcement: No active warrant found for user ${userId} to access ${resource} on case ${caseId}.`);
  }
}
