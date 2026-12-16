import { useMutation, useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import { INLINE_ERRORS } from '@/lib/api/inline-errors';
import { unwrap, type ApiResult } from '@/lib/api/unwrap';
import { AppError } from '@/lib/api/error';

export interface EvidenceDetail {
  evidence: {
    id: string;
    originalFileName: string;
    detectedMimeType: string | null;
    processingStatus: string;
    sha256Hash: string;
    sizeBytes: string | number;
    uploadedAt: string;
    origin?: 'UPLOAD' | 'CHAT' | 'BULK';
    uploadedById?: string | null;
    sha512Hash?: string;
    ledgerTxId?: string | null;
    artifacts?: { id: string; kind: string; sha256: string; tool: string; toolVersion: string; createdAt: string }[];
  };
  entities: { id: string; label: string; text: string }[];
}

export interface ProcessingStep {
  id: string;
  stage: string;
  status: string;
  error: string | null;
}

export interface IntegrityCheck {
  verified: boolean;
  stored: string;
  ledger: string;
}

export function useEvidenceDetail(id: string) {
  return useQuery({
    queryKey: ['evidence-file', id],
    queryFn: async () => {
      const result = (await apiClient.GET('/api/evidence/{id}', {
        params: { path: { id } },
        headers: INLINE_ERRORS,
      })) as ApiResult;
      return unwrap<EvidenceDetail>(result, (value) => Boolean(value.evidence) && Array.isArray(value.entities));
    },
    retry: false,
  });
}

export function useProcessingSteps(id: string) {
  return useQuery({
    queryKey: ['evidence-steps', id],
    queryFn: async () => {
      const result = (await apiClient.GET('/api/evidence/{id}/timeline', {
        params: { path: { id } },
        headers: INLINE_ERRORS,
      })) as ApiResult;
      return unwrap<{ timeline: ProcessingStep[] }>(result, (value) => Array.isArray(value.timeline)).timeline;
    },
    retry: false,
  });
}

export function useIntegrityCheck(id: string) {
  return useMutation({
    mutationFn: async () => {
      const result = (await apiClient.POST('/api/evidence/{id}/verify', {
        params: { path: { id } },
        body: {},
        headers: INLINE_ERRORS,
      })) as ApiResult;
      return unwrap<IntegrityCheck>(result, (value) => typeof value.verified === 'boolean');
    },
  });
}

/** What the ledger holds for this file. No `seq` means it holds nothing. */
export interface LedgerRecord {
  verified: boolean;
  seq?: number;
  entryHash?: string;
}

export function useLedgerRecord(id: string, sha256: string) {
  return useMutation({
    mutationFn: async () => {
      const result = (await apiClient.POST('/api/ledger/verify-hash', {
        body: { resourceType: 'EvidenceFile', resourceId: id, payloadHash: sha256 },
        headers: INLINE_ERRORS,
      })) as ApiResult;
      return unwrap<LedgerRecord>(result, (value) => typeof value.verified === 'boolean');
    },
  });
}

/** One watermarked page as an image. Each view asks for its own single-use token. */
export function usePageImage(id: string) {
  return useMutation({
    mutationFn: async (page: number) => {
      const session = (await apiClient.GET('/api/evidence/{id}/viewer-session', {
        params: { path: { id } },
        headers: INLINE_ERRORS,
      })) as ApiResult;
      const { tokenId } = unwrap<{ tokenId: string }>(session, (value) => Boolean(value.tokenId));
      const tile = (await apiClient.GET('/api/evidence/{id}/tile/{page}', {
        params: { path: { id, page: String(page) }, query: { token: tokenId } },
        headers: INLINE_ERRORS,
        parseAs: 'blob',
      })) as { data?: Blob; error?: unknown; response: { status: number } };
      if (tile.error || !tile.data) throw new AppError('This page could not be shown.', tile.response.status);
      return { page, image: tile.data };
    },
  });
}
