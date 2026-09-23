'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CheckCircle, XCircle } from 'lucide-react';
import { apiClient } from '@/lib/api/client';

export function ReviewTab({ caseId }: { caseId: string }) {
  const queryClient = useQueryClient();

  const { data: entityCandidates } = useQuery({
    queryKey: ['entity-resolution', 'candidates', caseId],
    queryFn: async () => {
      const res = await apiClient.GET('/api/entity-resolution/candidates', {
        params: { query: { caseId, status: 'PENDING' } }
      }) as any;
      if (res.error) throw res.error;
      return res.data;
    }
  });

  const confirmEntityMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/entity-resolution/candidates/${id}/confirm`, { method: 'POST' });
      if (!res.ok) throw new Error('Failed to confirm');
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['entity-resolution', 'candidates'] })
  });
  
  const rejectEntityMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/entity-resolution/candidates/${id}/reject`, { method: 'POST' });
      if (!res.ok) throw new Error('Failed to reject');
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['entity-resolution', 'candidates'] })
  });

  const candidatesData = (entityCandidates as any)?.data || [];

  return (
    <div className="space-y-8 p-4">
      <div className="space-y-4">
        <h2 className="text-xl font-semibold flex items-center justify-between">
          Entity Resolution Tasks
          <Badge variant="destructive">{candidatesData.length} Pending</Badge>
        </h2>
        <div className="border rounded-lg divide-y bg-card">
          {candidatesData.length > 0 ? (
            candidatesData.map((cand: any) => (
              <div key={cand.id} className="p-4 flex items-center justify-between">
                <div>
                  <p className="font-medium">Match Score: {((cand.confidenceScore || 0) * 100).toFixed(1)}%</p>
                  <p className="text-sm text-muted-foreground">
                    Merge {cand.sourcePerson?.fullName || cand.sourcePersonId} into {cand.candidatePerson?.fullName || cand.candidatePersonId}?
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button size="icon" variant="outline" className="text-green-600 hover:bg-green-50" onClick={() => confirmEntityMutation.mutate(cand.id)} disabled={confirmEntityMutation.isPending || rejectEntityMutation.isPending}>
                    <CheckCircle className="w-4 h-4" />
                  </Button>
                  <Button size="icon" variant="outline" className="text-red-600 hover:bg-red-50" onClick={() => rejectEntityMutation.mutate(cand.id)} disabled={confirmEntityMutation.isPending || rejectEntityMutation.isPending}>
                    <XCircle className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            ))
          ) : (
            <div className="p-4 text-sm text-muted-foreground">No pending entity resolutions.</div>
          )}
        </div>
      </div>
      
      <div className="space-y-4">
        <h2 className="text-xl font-semibold">Face Match Candidates</h2>
        <div className="border rounded-lg p-6 bg-card space-y-4 text-muted-foreground">
          Visual design for face match built in U3.
        </div>
      </div>
    </div>
  );
}
