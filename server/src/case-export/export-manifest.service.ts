import type { EvidenceFile, AuditLog } from '../generated/prisma/client.js';

export interface ManifestFileEntry {
  storageKey: string;
  originalFileName: string;
  sha256Hash: string;
  sha512Hash: string;
  ledgerTxId: string | null;
}

export interface ManifestEvent {
  action: string;
  occurredAt: string;
  actor: string | null;
  details: string;
}

export interface ExportManifest {
  version: string;
  generatedAt: string;
  caseId: string;
  exportedBy: string;
  files: ManifestFileEntry[];
  chainOfCustody: ManifestEvent[];
}

export function buildExportManifest(
  caseId: string,
  exportedByUserId: string,
  files: EvidenceFile[],
  auditLogs: AuditLog[]
): ExportManifest {
  const fileEntries: ManifestFileEntry[] = files.map((f) => ({
    storageKey: f.storageKey,
    originalFileName: f.originalFileName,
    sha256Hash: f.sha256Hash,
    sha512Hash: f.sha512Hash,
    ledgerTxId: f.ledgerTxId,
  }));

  const events: ManifestEvent[] = auditLogs.map((log) => ({
    action: log.action,
    occurredAt: log.createdAt.toISOString(),
    actor: log.userId || log.actorType,
    details: log.purpose || `Resource: ${log.resourceType} - ${log.resourceId}`,
  }));

  return {
    version: '1.0',
    generatedAt: new Date().toISOString(),
    caseId,
    exportedBy: exportedByUserId,
    files: fileEntries,
    chainOfCustody: events,
  };
}
