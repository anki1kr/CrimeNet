/**
 * Data-fetching hooks for the Command Map.
 * All requests go through /api/... which is reverse-proxied to the backend.
 */

import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';

export interface CrimeZoneScore {
  h3Index: string;
  offenseType: string | null;
  riskScore: number;
  band: 'GREEN' | 'AMBER' | 'RED';
  computedAt: string;
  sampleSize?: number; // number of incidents in the cell
}

export interface MapIncident {
  id: string;
  lat: number;
  lng: number;
  offenseType: string;
  occurredAt: string;
  caseId: string;
  caseTitle?: string;
  status?: string;
  location?: string;
  caseNumber?: string;
}

export interface LocationTrail {
  id: string;
  timestamps: number[];
  path: [number, number][]; // [lng, lat] pairs
}

export interface MapGeocodeSuggestion {
  id: string;
  label: string;
  longitude: number;
  latitude: number;
}

export function useMapZones(filters?: {
  offenseType?: string;
  windowDays?: number;
  jurisdictionId?: string;
}) {
  return useQuery({
    queryKey: ['map-zones', filters],
    queryFn: async () => {
      const res = await apiClient.GET('/api/map/zones', {
        params: {
          query: {
            offenseType: filters?.offenseType,
            windowDays: filters?.windowDays?.toString(),
            jurisdiction: filters?.jurisdictionId,
          },
        },
      });
      if (res.error) throw res.error;
      const data = res.data?.data ?? res.data ?? [];
      return data as CrimeZoneScore[];
    },
    staleTime: 30_000,
  });
}

export function useMapIncidents(
  timeRange: { from: Date; to: Date },
  filters?: { offenseType?: string; jurisdictionId?: string },
) {
  return useQuery({
    queryKey: ['map-incidents', timeRange.from.toISOString(), timeRange.to.toISOString(), filters],
    queryFn: async () => {
      const res = await apiClient.GET('/api/map/incidents' as never, {
        params: {
          query: {
            from: timeRange.from.toISOString(),
            to: timeRange.to.toISOString(),
            offenseType: filters?.offenseType,
            jurisdictionId: filters?.jurisdictionId,
          },
        },
      });
      if (res.error) {
        if (res.error.status === 404 || (res.response && res.response.status === 404)) {
          return [];
        }
        throw res.error;
      }
      const data = res.data?.data ?? res.data ?? [];
      return data as MapIncident[];
    },
    staleTime: 60_000,
  });
}

export function useJurisdictionBoundaries() {
  return useQuery({
    queryKey: ['map-jurisdictions'],
    queryFn: async () => {
      const res = await apiClient.GET('/api/map/jurisdictions' as never);
      if (res.error) {
        if (res.error.status === 404 || (res.response && res.response.status === 404)) {
          return { type: 'FeatureCollection', features: [] };
        }
        throw res.error;
      }
      return res.data?.data ?? res.data ?? { type: 'FeatureCollection', features: [] };
    },
    staleTime: Infinity,
  });
}

export function useLocationTrails(
  caseIds: string[],
  timeRange: { from: Date; to: Date },
) {
  return useQuery({
    queryKey: ['map-trails', caseIds, timeRange.from.toISOString()],
    queryFn: async () => {
      const res = await apiClient.GET('/api/map/trails' as never, {
        params: { query: { caseIds: caseIds.join(','), from: timeRange.from.toISOString(), to: timeRange.to.toISOString() } },
      });
      if (res.error) {
        if (res.error.status === 404 || (res.response && res.response.status === 404)) {
          return [];
        }
        throw res.error;
      }
      return (res.data?.data ?? res.data ?? []) as LocationTrail[];
    },
    enabled: caseIds.length > 0,
    staleTime: 60_000,
  });
}

export function useMapGeocode(query: string) {
  return useQuery({
    queryKey: ['map-geocode', query],
    queryFn: async () => {
      const res = await apiClient.GET('/api/map/geocode' as never, {
        params: { query: { q: query } },
      });
      if (res.error) {
        if (res.error.status === 404 || (res.response && res.response.status === 404)) {
          return [];
        }
        throw res.error;
      }
      return (res.data?.data ?? res.data ?? []) as MapGeocodeSuggestion[];
    },
    enabled: query.length >= 2,
    staleTime: 120_000,
  });
}
