import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import { INLINE_ERRORS } from '@/lib/api/inline-errors';
import { unwrap, type ApiResult } from '@/lib/api/unwrap';

export type ImportType = 'CDR' | 'BANK_STATEMENT';
/** Logical field to the column it is read from. */
export type Mapping = Record<string, string>;

export interface ImportPreview {
  fileType: ImportType;
  profileMatch: { needsMapping: boolean; suggestedMapping: Mapping; detectedHeaders: string[] };
  stats: {
    totalRows: number;
    validRows: number;
    errorRows: number;
    previewRows: Record<string, unknown>[];
    errors: { rowNumber: number; errors: string[] }[];
  };
}

export interface HolderAccount {
  accountNumber: string;
  ifsc: string;
  bankName: string;
  holderName?: string;
}

export interface ImportOutcome {
  inserted: number;
  skipped: number;
  errorRows: { rowNumber: number; errors: string[] }[];
}

export function useImportPreview(fileId: string) {
  return useMutation({
    mutationFn: async (body: { sourceType: ImportType; mapping?: Mapping }) => {
      const result = (await apiClient.POST('/api/evidence/{id}/import/preview', {
        params: { path: { id: fileId } },
        body,
        headers: INLINE_ERRORS,
      })) as ApiResult;
      return unwrap<ImportPreview>(result, (value) => Boolean(value.stats && value.profileMatch));
    },
  });
}

export function useImportCommit(caseId: string, fileId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: { sourceType: ImportType; mapping: Mapping; holderAccount?: HolderAccount }) => {
      const result = (await apiClient.POST('/api/evidence/{id}/import/commit', {
        params: { path: { id: fileId } },
        body,
        headers: INLINE_ERRORS,
      })) as ApiResult;
      return unwrap<ImportOutcome>(result, (value) => typeof value.inserted === 'number');
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['evidence', caseId] }),
  });
}
