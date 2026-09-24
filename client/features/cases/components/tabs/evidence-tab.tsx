'use client';

import { useQuery } from '@tanstack/react-query';
import { VaultOrchestrator } from '@/features/evidence/components/vault/vault-orchestrator';

export function EvidenceTab({ caseId }: { caseId: string }) {
  // We query existing evidence for this case
  const { data: evidenceList, isLoading, isError, refetch } = useQuery({
    queryKey: ['evidence', caseId],
    queryFn: async () => {
      const res = await fetch(`/api/evidence/cases/${caseId}`);
      if (!res.ok) throw new Error('Failed to fetch evidence');
      return res.json();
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
