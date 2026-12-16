'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { CheckCircle, XCircle } from 'lucide-react';
import { AppError } from '@/lib/api/error';
import { INLINE_ERRORS_HEADER } from '@/lib/api/inline-errors';
import { ErrorState, LoadingState, Note } from '../states';

const PAGE_LIMIT = 100;

interface Candidate {
  id: string;
  caseId: string;
  confidenceScore: number | null;
  sourcePerson?: { fullName: string | null } | null;
  candidatePerson?: { fullName: string | null } | null;
}

interface CandidatePage {
  total: number;
  candidates: Candidate[];
}

async function request(url: string, init?: RequestInit) {
  const res = await fetch(url, init);
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    throw new AppError(typeof body?.message === 'string' ? body.message : `Request failed (${res.status})`, res.status);
  }
  return body;
}

async function fetchCandidates(): Promise<CandidatePage> {
  const body = await request(`/api/entity-resolution/candidates?status=PENDING&limit=${PAGE_LIMIT}`, {
    headers: { [INLINE_ERRORS_HEADER]: '1' },
  });
  if (!Array.isArray(body?.data?.candidates)) throw new AppError('The server sent an unexpected reply', 502);
  return body.data;
}

export function ReviewTab({ caseId }: { caseId: string }) {
  const queryClient = useQueryClient();

  const { data, error, isPending, refetch } = useQuery({
    queryKey: ['entity-resolution', 'candidates', caseId],
    queryFn: fetchCandidates,
    retry: false,
  });

  const decide = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: 'confirm' | 'reject' }) =>
      request(`/api/entity-resolution/candidates/${id}/${decision}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', [INLINE_ERRORS_HEADER]: '1' },
        // The handler reads an optional reason from the body, so a body must be sent.
        body: '{}',
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['entity-resolution', 'candidates'] }),
  });

  // The endpoint returns every case the user can see, so keep this case only.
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
        <Note>{partial ? 'No match for this case among those checked.' : 'No pending identity matches for this case.'}</Note>
      </div>
    );
  } else {
    body = candidates.map((candidate) => {
      const source = candidate.sourcePerson?.fullName || 'unnamed record';
      const target = candidate.candidatePerson?.fullName || 'unnamed record';
      return (
        <div key={candidate.id} className="flex items-center justify-between gap-4 p-4">
          <div>
            <p className="font-medium">
              {candidate.confidenceScore === null
                ? 'Match score not recorded'
                : `Match score: ${(candidate.confidenceScore * 100).toFixed(1)}%`}
            </p>
            <p className="text-sm text-muted-foreground">Merge {source} into {target}?</p>
          </div>
          <div className="flex gap-2">
            <Button size="icon" variant="outline" aria-label={`Confirm merge of ${source} into ${target}`} className="text-green-600 hover:bg-green-50" disabled={decide.isPending} onClick={() => decide.mutate({ id: candidate.id, decision: 'confirm' })}>
              <CheckCircle className="h-4 w-4" />
            </Button>
            <Button size="icon" variant="outline" aria-label={`Reject merge of ${source} into ${target}`} className="text-red-600 hover:bg-red-50" disabled={decide.isPending} onClick={() => decide.mutate({ id: candidate.id, decision: 'reject' })}>
              <XCircle className="h-4 w-4" />
            </Button>
          </div>
        </div>
      );
    });
  }

  return (
    <div className="space-y-8 p-4">
      <section className="space-y-4" aria-label="Identity matches">
        <h2 className="text-xl font-semibold">Identity matches</h2>
        {partial && (
          <Note>Only the newest {data.candidates.length} of {data.total} pending matches across your cases were checked.</Note>
        )}
        {decide.isError && (
          <p role="alert" className="text-sm text-destructive">Decision not saved: {decide.error.message}</p>
        )}
        <div className="divide-y rounded-lg border bg-card">{body}</div>
      </section>

      <section className="space-y-4" aria-label="Face match candidates">
        <h2 className="text-xl font-semibold">Face match candidates</h2>
        <div className="rounded-lg border bg-card p-4">
          <Note>Face match review is not available on this tab yet.</Note>
        </div>
      </section>
    </div>
  );
}
