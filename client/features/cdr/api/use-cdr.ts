import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import { INLINE_ERRORS } from '@/lib/api/inline-errors';
import { unwrap, type ApiResult } from '@/lib/api/unwrap';

export interface Page<Row> {
  rows: Row[];
  truncated: boolean;
  message?: string;
}
export interface NumberRow { number: string; callCount: number }
export interface ContactRow {
  counterparty: string;
  callCount: number;
  totalDurationS: number;
  nightCallRatio: number;
  firstCall: string;
  lastCall: string;
}
export interface HourCell { hour: number; weekday: number; count: number }
export interface SwapRow {
  swapType: 'SIM_SWAP' | 'HANDSET_SWAP';
  imei: string | null;
  imsi: string | null;
  number: string | null;
  firstSeen: string;
  lastSeen: string;
}
export interface CommonRow {
  number: string;
  targetCount: number;
  totalCalls: number;
  firstContact: string;
  lastContact: string;
}

const isPage = (value: { rows?: unknown }) => Array.isArray(value.rows);

export function useCaseNumbers(caseId: string) {
  return useQuery({
    queryKey: ['cdr', caseId, 'numbers'],
    enabled: Boolean(caseId),
    queryFn: async () => {
      const result = (await apiClient.GET('/api/cases/{caseId}/cdr/numbers', {
        params: { path: { caseId } },
        headers: INLINE_ERRORS,
      })) as ApiResult;
      return unwrap<Page<NumberRow>>(result, isPage);
    },
    retry: false,
  });
}

function useAnalysis<Row>(key: unknown[], enabled: boolean, send: () => Promise<unknown>) {
  return useQuery({
    queryKey: ['cdr', ...key],
    enabled,
    queryFn: async () => unwrap<Page<Row>>((await send()) as ApiResult, isPage),
    retry: false,
  });
}

export const useTopContacts = (caseId: string, target: string) =>
  useAnalysis<ContactRow>([caseId, 'contacts', target], Boolean(target), () =>
    apiClient.POST('/api/cases/{caseId}/cdr/top-contacts', {
      params: { path: { caseId } },
      body: { target },
      headers: INLINE_ERRORS,
    }),
  );

export const useBusyHours = (caseId: string, target: string) =>
  useAnalysis<HourCell>([caseId, 'hours', target], Boolean(target), () =>
    apiClient.POST('/api/cases/{caseId}/cdr/activity-heatmap', {
      params: { path: { caseId } },
      body: { target },
      headers: INLINE_ERRORS,
    }),
  );

export const useSwaps = (caseId: string, target: string) =>
  useAnalysis<SwapRow>([caseId, 'swaps', target], Boolean(target), () =>
    apiClient.POST('/api/cases/{caseId}/cdr/imei-imsi', {
      params: { path: { caseId } },
      body: { target },
      headers: INLINE_ERRORS,
    }),
  );

export const useCommonNumbers = (caseId: string, targets: string[]) =>
  useAnalysis<CommonRow>([caseId, 'common', targets], targets.length >= 2, () =>
    apiClient.POST('/api/cases/{caseId}/cdr/common-numbers', {
      params: { path: { caseId } },
      body: { targets },
      headers: INLINE_ERRORS,
    }),
  );
