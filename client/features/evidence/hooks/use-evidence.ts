import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';

export function useEvidenceCitations(caseId: string, evidenceId: string) {
  return useQuery({
    queryKey: ['evidence-citations', caseId, evidenceId],
    queryFn: async () => {
      // Assuming GET /api/cases/{caseId}/evidence/{evidenceId}/citations is the U5 standard hook path
      const res = await (apiClient as any).GET('/api/cases/{caseId}/evidence/{evidenceId}/citations', {
        params: { path: { caseId, evidenceId } }
      });
      if (res.error) throw res.error;
      return res.data;
    },
    enabled: !!caseId && !!evidenceId,
  });
}

export function useEvidenceOffsets(caseId: string, evidenceId: string) {
  return useQuery({
    queryKey: ['evidence-offsets', caseId, evidenceId],
    queryFn: async () => {
      const res = await (apiClient as any).GET('/api/cases/{caseId}/evidence/{evidenceId}/offsets', {
        params: { path: { caseId, evidenceId } }
      });
      if (res.error) throw res.error;
      return res.data;
    },
    enabled: !!caseId && !!evidenceId,
  });
}

export function useEvidenceFaceBoxes(caseId: string, evidenceId: string) {
  return useQuery({
    queryKey: ['evidence-face-boxes', caseId, evidenceId],
    queryFn: async () => {
      const res = await (apiClient as any).GET('/api/cases/{caseId}/evidence/{evidenceId}/face-boxes', {
        params: { path: { caseId, evidenceId } }
      });
      if (res.error) throw res.error;
      return res.data;
    },
    enabled: !!caseId && !!evidenceId,
  });
}

export function useEvidenceExif(caseId: string, evidenceId: string) {
  return useQuery({
    queryKey: ['evidence-exif', caseId, evidenceId],
    queryFn: async () => {
      const res = await (apiClient as any).GET('/api/cases/{caseId}/evidence/{evidenceId}/exif', {
        params: { path: { caseId, evidenceId } }
      });
      if (res.error) throw res.error;
      return res.data;
    },
    enabled: !!caseId && !!evidenceId,
  });
}
