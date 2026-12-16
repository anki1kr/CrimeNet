import { useQuery } from '@tanstack/react-query';
import { apiClient as api } from '@/lib/api/client';
import { components } from '@/lib/api/generated-types';

export type DashboardSummary = components['schemas']['DashboardSummary'];

export function useDashboardSummary(scope: 'me' | 'station' | 'org' = 'me') {
  return useQuery({
    queryKey: ['dashboard', 'summary', scope],
    queryFn: async () => {
      const { data, error } = await api.GET('/api/dashboard/summary', {
        params: {
          query: { scope }
        }
      });
      if (error) throw error;
      // Server answers with the AppResponse envelope { success, message, data }.
      return data?.data as DashboardSummary;
    },
    // The server caches for 30s, so we can set staleTime to 30s as well
    staleTime: 30000,
    refetchInterval: 30000
  });
}
