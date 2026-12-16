import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import { INLINE_ERRORS } from '@/lib/api/inline-errors';
import { unwrap } from '@/lib/api/unwrap';
import type { CaseChartData } from '../types';

const isChart = (value: unknown): value is CaseChartData => {
    const chart = value as CaseChartData | undefined;
    return Array.isArray(chart?.nodes) && Array.isArray(chart?.links) && Array.isArray(chart?.evidence);
};

export function useChart(caseId: string) {
    return useQuery({
        queryKey: ['graph', caseId, 'chart'],
        queryFn: async () =>
            unwrap<CaseChartData>(
                await apiClient.GET('/api/graph/{caseId}/chart', { params: { path: { caseId } }, headers: INLINE_ERRORS }),
                isChart,
            ),
        retry: false,
    });
}
