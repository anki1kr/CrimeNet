import { useQuery } from '@tanstack/react-query';

export interface CrimeZoneScore {
  h3Index: string;
  offenseType: string | null;
  riskScore: number;
  band: 'GREEN' | 'AMBER' | 'RED';
  computedAt: string;
}

export interface MapZonesResponse {
  success: boolean;
  message: string;
  data: CrimeZoneScore[];
}

import { apiClient } from '@/lib/api/client';

export function useMapZones(filters?: { offenseType?: string; band?: string; windowDays?: number }) {
  return useQuery({
    queryKey: ['map-zones', filters],
    queryFn: async () => {
      const res = await apiClient.GET('/api/map/zones', {
        params: { query: { 
          offenseType: filters?.offenseType, 
          band: filters?.band, 
          windowDays: filters?.windowDays?.toString() 
        } }
      }) as any;
      if (res.error) throw res.error;
      return res.data as any; // Cast back to MapZonesResponse where used if needed
    },
  });
}
