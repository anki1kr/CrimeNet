import { apiClient } from '@/lib/api/client';

export interface ExportRecord {
  id: string;
  status: string;
  /** Set when the manifest's hash was recorded on the ledger. */
  ledgerAnchorId?: string | null;
}

export const exportDownloadUrl = (caseId: string, exportId: string) => `/api/cases/${caseId}/export/${exportId}/download`;

/** Throws, with the server's reason, unless the server says the package is complete. */
export async function exportCase(caseId: string): Promise<ExportRecord> {
  const res = (await apiClient.POST('/api/cases/{id}/export', { params: { path: { id: caseId } } })) as {
    data?: { data?: ExportRecord };
    error?: { message?: string };
  };
  const record = res.data?.data;
  if (res.error || record?.status !== 'COMPLETED') throw new Error(res.error?.message || 'The export did not complete.');
  return record;
}
