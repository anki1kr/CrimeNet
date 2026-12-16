import { useMutation, useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import { INLINE_ERRORS } from '@/lib/api/inline-errors';
import { unwrap, type ApiResult } from '@/lib/api/unwrap';

export interface MoneyNode { id: string; type: 'ACCOUNT' | 'VPA'; label: string; isCashOutPoint?: boolean }
export interface MoneyMap {
  nodes: MoneyNode[];
  edges: { source: string; target: string; type: 'HAS_VPA' | 'TRANSACTED'; amount?: number; count?: number }[];
}
export interface MuleScore {
  score: number;
  riskBand: 'LOW' | 'MEDIUM' | 'HIGH';
  firedRules: { rule: string; value: number; threshold: number; weight: number }[];
}
export interface Trail {
  destinationAccountId: string;
  totalAmount: number;
  hops: { depth: number; transactionId: string; fromAccountId: string; toAccountId: string; amount: number; occurredAt: string }[];
}

export function useMoneyMap(caseId: string) {
  return useQuery({
    queryKey: ['money', caseId, 'map'],
    enabled: Boolean(caseId),
    queryFn: async () => {
      const result = (await apiClient.GET('/api/cases/{id}/money/upi-graph', {
        params: { path: { id: caseId } },
        headers: INLINE_ERRORS,
      })) as ApiResult;
      return unwrap<MoneyMap>(result, (map) => Array.isArray(map.nodes));
    },
    retry: false,
  });
}

export function useMuleScore(caseId: string, accountId: string) {
  return useQuery({
    queryKey: ['money', caseId, 'mule', accountId],
    queryFn: async () => {
      const result = (await apiClient.POST('/api/cases/{id}/money/mule-score', {
        params: { path: { id: caseId } },
        body: { accountId },
        headers: INLINE_ERRORS,
      })) as ApiResult;
      return unwrap<MuleScore>(result, (mule) => Array.isArray(mule.firedRules));
    },
    retry: false,
  });
}

export function useTrails(caseId: string, fromAccountId: string) {
  return useQuery({
    queryKey: ['money', caseId, 'trail', fromAccountId],
    queryFn: async () => {
      const result = (await apiClient.POST('/api/cases/{id}/money/trail', {
        params: { path: { id: caseId } },
        body: { fromAccountId },
        headers: INLINE_ERRORS,
      })) as ApiResult;
      return unwrap<Trail[]>(result, Array.isArray);
    },
    retry: false,
  });
}

/** The server refuses this unless the case holds a warrant for financial records. */
export function useWatchList(caseId: string) {
  return useMutation({
    mutationFn: async (accountId: string) => {
      const result = (await apiClient.POST('/api/cases/{id}/money/watch-list', {
        params: { path: { id: caseId } },
        body: { accountIds: [accountId] },
        headers: INLINE_ERRORS,
      })) as ApiResult;
      return unwrap<{ csv: string }>(result, (list) => typeof list.csv === 'string');
    },
  });
}
