import { apiClient } from '@/lib/api/client';
'use client';

import { useQuery } from '@tanstack/react-query';
import { VaultOrchestrator } from '@/features/evidence/components/vault/vault-orchestrator';

export function EvidenceTab({ caseId }: { caseId: string }) {
  // We query existing evidence for this case
  const { data: evidenceList, isLoading, isError, refetch } = useQuery({
    queryKey: ['evidence', caseId],
    queryFn: async () => {
      const res = await apiClient.GET('/api/evidence/cases/{caseId}', { params: { path: { caseId } } }); if (res.error) throw res.error; return res.data?.data || [];
    }
  });

  return (
    <div className="flex-1 w-full h-full min-h-0 flex flex-col">
      <VaultOrchestrator 
        data={evidenceList?.data?.items || []}
        isLoading={isLoading}
      />
    </div>
  );
}
