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

export function useMapZones(filters?: { offenseType?: string; band?: string; windowDays?: number }) {
  return useQuery({
    queryKey: ['map-zones', filters],
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      if (filters?.offenseType) searchParams.set('offenseType', filters.offenseType);
      if (filters?.band) searchParams.set('band', filters.band);
      if (filters?.windowDays) searchParams.set('windowDays', filters.windowDays.toString());

      const res = await fetch(`/api/map/zones?${searchParams.toString()}`);
      if (!res.ok) {
        throw new Error('Failed to fetch map zones');
      }
      return res.json() as Promise<MapZonesResponse>;
    },
  });
}
