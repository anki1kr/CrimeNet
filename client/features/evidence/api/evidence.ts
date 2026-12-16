import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import type { EvidenceItem } from '../components/vault/vault-grid';

export const SOURCE_TYPES = ['FIR', 'CDR', 'BANK_STATEMENT', 'SURVEILLANCE', 'SOCIAL_MEDIA', 'CRIMINAL_DB', 'PHOTO'] as const;

interface EvidenceRow {
  id: string;
  originalFileName: string;
  detectedMimeType?: string | null;
  declaredMimeType?: string | null;
  processingStatus: string;
  classification?: string | null;
  uploadedAt: string;
  sourceType?: string | null;
  importSummary?: unknown;
}

export interface PendingImport {
  id: string;
  title: string;
  /** What the officer said the file holds at upload, when it is something that can be imported. */
  importType: 'CDR' | 'BANK_STATEMENT' | null;
}

const TABLE_TYPES = [
  'text/csv',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
];

/** Null unless the file is a table that has been processed and not yet imported. */
export function toPendingImport(row: EvidenceRow): PendingImport | null {
  const mime = row.detectedMimeType || row.declaredMimeType || '';
  if (!TABLE_TYPES.includes(mime) || row.processingStatus !== 'NEEDS_REVIEW' || row.importSummary) return null;
  const stored = row.sourceType ?? null;
  if (stored !== null && stored !== 'CDR' && stored !== 'BANK_STATEMENT') return null;
  return { id: row.id, title: row.originalFileName, importType: stored };
}

const WAITING = ['UPLOADED', 'SCANNING', 'QUEUED', 'PROCESSING'];
const CLASSIFICATIONS = ['ROUTINE', 'SENSITIVE', 'RESTRICTED'];

function mediaKind(mime: string): EvidenceItem['sourceType'] {
  if (mime.startsWith('image/')) return 'IMAGE';
  if (mime.startsWith('video/')) return 'VIDEO';
  if (mime.startsWith('audio/')) return 'AUDIO';
  return 'DOCUMENT';
}

export function toEvidenceItem(row: EvidenceRow): EvidenceItem {
  const status = row.processingStatus;
  return {
    id: row.id,
    title: row.originalFileName,
    sourceType: mediaKind(row.detectedMimeType || row.declaredMimeType || ''),
    classification: CLASSIFICATIONS.includes(row.classification ?? '') ? (row.classification as EvidenceItem['classification']) : null,
    status:
      status === 'COMPLETED' ? 'success' : status === 'FAILED' || status === 'QUARANTINED' ? 'error' : status === 'NEEDS_REVIEW' ? 'warning' : 'info',
    statusLabel: status.replace(/_/g, ' ').toLowerCase(),
    quarantine: status === 'QUARANTINED',
    uploadedAt: row.uploadedAt,
  };
}

export function useCaseEvidence(caseId: string) {
  return useQuery({
    queryKey: ['evidence', caseId],
    queryFn: async () => {
      const res = (await apiClient.GET('/api/evidence/cases/{caseId}', { params: { path: { caseId } } })) as {
        data?: { data?: { items?: EvidenceRow[] } };
        error?: unknown;
      };
      const items = res.data?.data?.items;
      if (res.error || !items) throw res.error ?? new Error('No answer');
      return {
        items: items.map(toEvidenceItem),
        pendingImports: items.map(toPendingImport).filter((file) => file !== null),
      };
    },
    // Keep asking while any file is still being processed.
    refetchInterval: (query) => (query.state.data?.items.some((item) => WAITING.some((s) => s.toLowerCase() === item.statusLabel)) ? 3000 : false),
  });
}

interface UploadAnswer {
  results?: { fileName: string; evidenceFileId: string; status: string }[];
  errors?: { fileName?: string; error: string }[];
}

/** One request per file, so each file gets its own answer. Throws unless the server accepted it. */
export function useUploadEvidence(caseId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ file, sourceType }: { file: File; sourceType?: string }) => {
      const res = (await apiClient.POST('/api/evidence/cases/{caseId}', {
        params: { path: { caseId }, query: sourceType ? { sourceType } : {} },
        body: { file: file as unknown as string },
        bodySerializer: () => {
          const form = new FormData();
          form.append('file', file);
          return form;
        },
      })) as { data?: { data?: UploadAnswer }; error?: { message?: string } };
      const accepted = res.data?.data?.results?.[0];
      if (res.error || !accepted) {
        throw new Error(res.data?.data?.errors?.[0]?.error || res.error?.message || 'The server did not accept the file.');
      }
      return accepted;
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['evidence', caseId] }),
  });
}
