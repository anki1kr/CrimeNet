"use client";

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Search, ShieldAlert } from 'lucide-react';
import { PageFrame } from '@/components/app-shell/page-frame';
import { StatusPill } from '@/components/sentinel/core/status-pill';
import { EmptyState } from '@/components/sentinel/core/empty-state';
import { usePeople, type PeopleQuery } from '../api/use-people';
import { unidentified } from '../lib/identity';
import { InferredMark } from './inferred-mark';
import { ErrorState, LoadingState } from './request-state';

export function PeopleIndex() {
  const [draft, setDraft] = useState('');
  const [query, setQuery] = useState<PeopleQuery>({ page: 1 });
  const { data, isPending, error, refetch } = usePeople(query);

  const filtered = Boolean(query.q || query.status);
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const clear = () => {
    setDraft('');
    setQuery({ page: 1 });
  };

  return (
    <PageFrame title="People" description="People recorded in the cases you can read.">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setQuery({ ...query, q: draft.trim() || undefined, page: 1 });
        }}
        className="flex flex-wrap gap-3 rounded-xl border border-foreground/15 bg-background p-4"
      >
        <input
          type="search"
          aria-label="Search by name or exact alias"
          value={draft}
          maxLength={100}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Name, or an exact alias"
          className="min-w-[220px] flex-1 rounded-lg border border-foreground/20 bg-background px-3 py-2 text-sm"
        />
        <select
          aria-label="Identification status"
          value={query.status ?? ''}
          onChange={(event) =>
            setQuery({ ...query, status: (event.target.value || undefined) as PeopleQuery['status'], page: 1 })
          }
          className="rounded-lg border border-foreground/20 bg-background px-2.5 py-2 text-sm"
        >
          <option value="">All statuses</option>
          <option value="IDENTIFIED">Identified</option>
          <option value="UNIDENTIFIED">Unidentified</option>
        </select>
        <button type="submit" className="flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground">
          <Search className="w-4 h-4" /> Search
        </button>
        <p className="w-full text-xs text-foreground/50">Protected people are never matched by a name search.</p>
      </form>

      {isPending ? (
        <LoadingState label="Loading people..." />
      ) : error ? (
        <ErrorState title="Could not load people" message={error.message} onRetry={() => void refetch()} />
      ) : data.people.length === 0 ? (
        filtered || data.total > 0 ? (
          <EmptyState title="No matching people" description="No one in your cases matches this search." actionLabel="Clear search" onAction={clear} />
        ) : (
          <EmptyState title="No people yet" description="No people are recorded in the cases you can read." />
        )
      ) : (
        <>
          <p className="text-xs text-foreground/60">
            {data.total} {data.total === 1 ? 'person' : 'people'}
          </p>
          <ul className="divide-y divide-border border-y border-border">
            {data.people.map((person) => (
              <li key={person.id} className="grid gap-x-4 gap-y-1 py-3 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center">
                <div className="min-w-0">
                  <h2 className="font-semibold text-foreground">
                    {person.isRedacted ? 'Name withheld' : (person.fullName ?? unidentified(person.id))}
                  </h2>
                  <InferredMark source={person.identitySource} />
                  <p className="text-xs text-muted-foreground">
                    In {person.caseCount} of your cases
                    {!person.isRedacted && person.aliases.length > 0 ? `. Also known as ${person.aliases.join(', ')}` : ''}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {person.isProtected && (
                    <span className="inline-flex items-center gap-1 rounded border border-threat/30 bg-threat/10 px-2 py-0.5 text-xs font-medium text-threat">
                      <ShieldAlert className="w-3 h-3" /> {person.isMinor ? 'Protected: minor' : 'Protected identity'}
                    </span>
                  )}
                  <StatusPill
                    status={person.status === 'IDENTIFIED' ? 'success' : 'warning'}
                    label={person.status === 'IDENTIFIED' ? 'Identified' : 'Unidentified'}
                  />
                </div>
                <Link href={`/people/${person.id}`} className="inline-flex items-center gap-1 text-sm font-medium text-primary">
                  View profile <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </li>
            ))}
          </ul>
          {pages > 1 && (
            <nav aria-label="Pages" className="flex items-center justify-center gap-3 text-sm">
              <button type="button" disabled={query.page <= 1} onClick={() => setQuery({ ...query, page: query.page - 1 })} className="rounded border px-3 py-1 disabled:opacity-40">
                Previous
              </button>
              <span>
                Page {query.page} of {pages}
              </span>
              <button type="button" disabled={query.page >= pages} onClick={() => setQuery({ ...query, page: query.page + 1 })} className="rounded border px-3 py-1 disabled:opacity-40">
                Next
              </button>
            </nav>
          )}
        </>
      )}
    </PageFrame>
  );
}

export default PeopleIndex;
