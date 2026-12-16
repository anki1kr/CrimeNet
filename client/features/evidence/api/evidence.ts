import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import type { EvidenceItem } from '../components/vault/vault-grid';

export const SOURCE_TYPES = ['FIR', 'CDR', 'BANK_STATEMENT', 'SURVEILLANCE', 'SOCIAL_MEDIA', 'CRIMINAL_DB', 'PHOTO'] as const;
export type SourceType = (typeof SOURCE_TYPES)[number];

export const SOURCE_LABEL: Record<SourceType, string> = {
  FIR: 'FIR',
  CDR: 'Call records',
  BANK_STATEMENT: 'Bank statement',
  SURVEILLANCE: 'Surveillance report',
  SOCIAL_MEDIA: 'Social media',
  CRIMINAL_DB: 'Criminal database record',
  PHOTO: 'Photo',
};

/** The server lists the newest files of a case only, this many. */
const LISTED = 50;

interface EvidenceRow {
  id: string;
  originalFileName: string;
  detectedMimeType?: string | null;
  declaredMimeType?: string | null;
  processingStatus: string;
  classification?: string | null;
  uploadedAt: string;
  sourceType?: string | null;
  /** What the server read the file to be; nobody has confirmed it. */
  suggestedSourceType?: SourceType | null;
  importSummary?: unknown;
}

export interface PendingImport {
  id: string;
  title: string;
  /** What the officer said the file holds at upload, when it is something that can be imported. */
  importType: 'CDR' | 'BANK_STATEMENT' | null;
  /** What the server read it to be, when the officer has said nothing. */
  suggestedType?: 'CDR' | 'BANK_STATEMENT';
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
  const guess = row.suggestedSourceType;
  const suggestedType = stored === null && (guess === 'CDR' || guess === 'BANK_STATEMENT') ? guess : undefined;
  return { id: row.id, title: row.originalFileName, importType: stored, ...(suggestedType && { suggestedType }) };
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

async function fetchCaseEvidence(caseId: string) {
  const res = (await apiClient.GET('/api/evidence/cases/{caseId}', { params: { path: { caseId } } })) as {
    data?: { data?: { items?: EvidenceRow[] } };
    error?: unknown;
  };
  const rows = res.data?.data?.items;
  if (res.error || !rows) throw res.error ?? new Error('No answer');
  return {
    rows,
    items: rows.map(toEvidenceItem),
    pendingImports: rows.map(toPendingImport).filter((file) => file !== null),
  };
}

export function useCaseEvidence(caseId: string) {
  return useQuery({
    queryKey: ['evidence', caseId],
    queryFn: () => fetchCaseEvidence(caseId),
    // Keep asking while any file is still being processed.
    refetchInterval: (query) => (query.state.data?.items.some((item) => WAITING.some((s) => s.toLowerCase() === item.statusLabel)) ? 3000 : false),
  });
}

interface UploadAnswer {
  results?: { fileName: string; evidenceFileId: string; status: string; sourceType?: SourceType | null }[];
  errors?: { fileName?: string; error: string }[];
}

export interface Uploaded {
  evidenceFileId: string;
  status: string;
  /** The type now on record for the file. */
  sourceType: SourceType | null;
  suggestedSourceType: SourceType | null;
  /** The case already held this file, so nothing new was added. */
  duplicate: boolean;
}

/** One request per file, so each file gets its own answer. Throws unless the server accepted it. */
export function useUploadEvidence(caseId: string) {
  const queryClient = useQueryClient();
  const queryKey = ['evidence', caseId];
  return useMutation({
    mutationFn: async ({ file, sourceType }: { file: File; sourceType?: string }): Promise<Uploaded> => {
      // The server answers a repeat upload with the file it already has, so note what is there first.
      const before = await queryClient
        .ensureQueryData({ queryKey, queryFn: () => fetchCaseEvidence(caseId) })
        .catch(() => null);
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
      const id = accepted.evidenceFileId;
      const after = await fetchCaseEvidence(caseId).catch(() => null);
      if (after) queryClient.setQueryData(queryKey, after);
      const row = after?.rows.find((r) => r.id === id);
      return {
        evidenceFileId: id,
        status: accepted.status,
        sourceType: accepted.sourceType ?? row?.sourceType as SourceType | null ?? null,
        suggestedSourceType: row?.suggestedSourceType ?? null,
        // A new file is always among the newest, so one missing from a full list is an old one.
        duplicate:
          Boolean(before?.rows.some((r) => r.id === id)) ||
          Boolean(after && after.rows.length >= LISTED && !row),
      };
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });
}
