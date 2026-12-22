'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { request } from '@/features/review/api/candidate';
import { ERSideBySide } from '@/features/review/components/er-side-by-side';
import { unidentified } from '@/features/people/lib/identity';
import { AppError } from '@/lib/api/error';
import { INLINE_ERRORS_HEADER } from '@/lib/api/inline-errors';
import { ErrorState, LoadingState, Note } from '../states';

const PAGE_LIMIT = 100;

interface Candidate {
  id: string;
  caseId: string;
  confidenceScore: number | null;
  sourcePersonId?: string | null;
  candidatePersonId?: string;
  sourcePerson?: { id?: string; fullName: string | null } | null;
  candidatePerson?: { id?: string; fullName: string | null } | null;
}

interface CandidatePage {
  total: number;
  candidates: Candidate[];
}

async function fetchCandidates(caseId: string): Promise<CandidatePage> {
  const query = new URLSearchParams({ status: 'PENDING', caseId, limit: String(PAGE_LIMIT) });
  const body = await request(`/api/entity-resolution/candidates?${query}`, {
    headers: { [INLINE_ERRORS_HEADER]: '1' },
  });
  if (!Array.isArray(body?.data?.candidates)) throw new AppError('The server sent an unexpected reply', 502);
  return body.data;
}

export function ReviewTab({ caseId }: { caseId: string }) {
  const queryClient = useQueryClient();
  const [comparing, setComparing] = useState<string | null>(null);

  const { data, error, isPending, refetch } = useQuery({
    queryKey: ['entity-resolution', 'candidates', caseId],
    queryFn: () => fetchCandidates(caseId),
    retry: false,
  });

  const decide = useMutation({
    mutationFn: ({ id, decision, reason }: { id: string; decision: 'confirm' | 'reject'; reason: string }) =>
      request(`/api/entity-resolution/candidates/${id}/${decision}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', [INLINE_ERRORS_HEADER]: '1' },
        body: JSON.stringify({ reason }),
      }),
    onSuccess: () => {
      setComparing(null);
      return queryClient.invalidateQueries({ queryKey: ['entity-resolution', 'candidates'] });
    },
  });

  // Likeliest first, as the server sends them. Nothing of another case is shown, whatever arrives.
  const candidates = data?.candidates.filter((candidate) => candidate.caseId === caseId) ?? [];
  const partial = data !== undefined && data.total > data.candidates.length;

  let body;
  if (isPending) body = <LoadingState label="Loading identity matches..." />;
  else if (!data) {
    body = error instanceof AppError && error.status === 403
      ? <div className="p-4"><Note>Your role cannot review identity matches.</Note></div>
      : <ErrorState title="Identity matches could not be loaded" message={error?.message} onRetry={() => void refetch()} />;
  } else if (candidates.length === 0) {
    body = (
      <div className="p-4">
        <Note>No pending identity matches for this case.</Note>
      </div>
    );
  } else {
    body = candidates.map((candidate) => {
      const name = (person: Candidate['sourcePerson'], personId: string | null | undefined) =>
        person?.fullName || unidentified(person?.id ?? personId ?? candidate.id);
      const source = name(candidate.sourcePerson, candidate.sourcePersonId);
      const target = name(candidate.candidatePerson, candidate.candidatePersonId);
      const open = comparing === candidate.id;
      return (
        <div key={candidate.id} className="space-y-4 p-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="font-medium">
                {candidate.confidenceScore === null
                  ? 'Match score not recorded'
                  : `Match score: ${(candidate.confidenceScore * 100).toFixed(1)}%`}
              </p>
              <p className="text-sm text-muted-foreground">Merge {source} into {target}?</p>
            </div>
            {!open && (
              <Button variant="outline" aria-label={`Compare ${source} with ${target}`} onClick={() => setComparing(candidate.id)}>
                Compare before deciding
              </Button>
            )}
          </div>
          {open && (
            <ERSideBySide
              candidateId={candidate.id}
              caseId={caseId}
              busy={decide.isPending}
              onDecide={(decision, reason) => decide.mutate({ id: candidate.id, decision, reason })}
              onClose={() => setComparing(null)}
            />
          )}
        </div>
      );
    });
  }

  return (
    <div className="space-y-8 p-4">
      <section className="space-y-4" aria-label="Identity matches">
        <h2 className="text-xl font-semibold">Identity matches</h2>
        {partial && (
          <Note>Showing the {data.candidates.length} likeliest of {data.total} pending matches.</Note>
        )}
        {decide.isError && (
          <p role="alert" className="text-sm text-destructive">Decision not saved: {decide.error.message}</p>
        )}
        <div className="divide-y rounded-lg border bg-card">{body}</div>
      </section>
    </div>
  );
}
