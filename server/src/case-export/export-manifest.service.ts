import type { EvidenceFile, AuditLog } from '../generated/prisma/client.js';
import { packagedNames } from './package-entries.js';

export interface ManifestFileEntry {
  storageKey: string;
  originalFileName: string;
  /** The name under evidence/ in the package. Absent from packages made before it was recorded. */
  packagedAs?: string;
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

/** Who asked for the package. */
export interface ExportRequester {
  id: string;
  name: string;
  role: string | null;
  /** Their police station. */
  station: string | null;
}

export interface ExportFilters {
  /** The files that were picked, or null when every file of the case was asked for. */
  evidenceIds: string[] | null;
}

export interface ExportManifest {
  version: string;
  generatedAt: string;
  caseId: string;
  exportedBy: string;
  /** These three are absent from packages made before they were recorded. */
  exportId?: string;
  requestedBy?: ExportRequester;
  filters?: ExportFilters;
  files: ManifestFileEntry[];
  chainOfCustody: ManifestEvent[];
}

export function buildExportManifest(
  caseId: string,
  request: { exportId: string; requestedBy: ExportRequester; filters: ExportFilters },
  files: EvidenceFile[],
  auditLogs: AuditLog[]
): ExportManifest {
  const names = packagedNames(files.map((f) => f.originalFileName));
  const fileEntries: ManifestFileEntry[] = files.map((f, index) => ({
    storageKey: f.storageKey,
    originalFileName: f.originalFileName,
    packagedAs: names[index],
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
    version: '1.1',
    generatedAt: new Date().toISOString(),
    caseId,
    exportedBy: request.requestedBy.id,
    ...request,
    files: fileEntries,
    chainOfCustody: events,
  };
}
