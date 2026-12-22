'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowRight, Network, Star } from 'lucide-react';
import { analyse } from '@/features/link-chart/analysis';
import { useChart } from '@/features/link-chart/api/use-chart';
import { KIND_COLOUR, groupColour } from '@/features/link-chart/look';
import { compactRupees } from '@/features/link-chart/model';

const TILES = [
  { key: 'people', label: 'People', colour: KIND_COLOUR.person },
  { key: 'phones', label: 'Phones', colour: KIND_COLOUR.phone },
  { key: 'accounts', label: 'Accounts', colour: KIND_COLOUR.account },
  { key: 'calls', label: 'Calls', colour: '#A78BFA' },
] as const;

/** What the records add up to, worked out from the same chart the officer can open. */
export function CaseSnapshot({ caseId }: { caseId: string }) {
  const { data } = useChart(caseId);
  const insight = useMemo(() => (data ? analyse(data.nodes, data.links, data.newContacts) : null), [data]);

  // Nothing is shown until there is something to say: the overview must not wait on, or break because of, this card.
  if (!data || !insight || insight.ranked.length === 0) return null;

  const { stats } = insight;
  const byId = new Map(data.nodes.map((node) => [node.id, node]));
  const central = insight.people.slice(0, 3);
  const flags = insight.flags.slice(0, 3);

  return (
    <section aria-labelledby="snapshot-title" className="overflow-hidden rounded-xl border bg-card shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/40 px-5 py-3">
        <h2 id="snapshot-title" className="flex items-center gap-2 text-sm font-semibold">
          <Network className="h-4 w-4 text-primary" aria-hidden /> Case at a glance
        </h2>
        <Link href={`/cases/${caseId}/graph`} className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
          Open the link chart <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>

      <div className="grid gap-px bg-border sm:grid-cols-3 lg:grid-cols-6">
        {TILES.map((tile) => (
          <div key={tile.key} className="bg-card px-5 py-4" style={{ boxShadow: `inset 0 3px 0 ${tile.colour}` }}>
            <div className="text-2xl font-semibold tabular-nums">{stats[tile.key]}</div>
            <div className="text-xs text-muted-foreground">{tile.label}</div>
          </div>
        ))}
        <div className="bg-card px-5 py-4" style={{ boxShadow: 'inset 0 3px 0 #FB7185' }}>
          <div className="text-2xl font-semibold tabular-nums">{stats.groups}</div>
          <div className="text-xs text-muted-foreground">Groups found</div>
        </div>
        <div className="bg-card px-5 py-4" style={{ boxShadow: 'inset 0 3px 0 #FBBF24' }}>
          <div className="text-2xl font-semibold tabular-nums">{stats.moved > 0 ? compactRupees.format(stats.moved) : '0'}</div>
          <div className="text-xs text-muted-foreground">Money moved</div>
        </div>
      </div>

      {(central.length > 0 || flags.length > 0) && (
        <div className="grid gap-6 px-5 py-4 md:grid-cols-2">
          {central.length > 0 && (
            <div>
              <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <Star className="h-3.5 w-3.5" aria-hidden /> Most central people
              </h3>
              <ol className="space-y-2">
                {central.map(({ id, links }, position) => {
                  const m = insight.metrics.get(id)!;
                  return (
                    <li key={id} className="flex items-center gap-3 text-sm">
                      <span
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white"
                        style={{ background: groupColour(m.group ?? position) }}
                      >
                        {position + 1}
                      </span>
                      <span className="min-w-0 flex-1 truncate font-medium">{byId.get(id)?.label}</span>
                      <span className="text-xs text-muted-foreground">{links} links</span>
                    </li>
                  );
                })}
              </ol>
            </div>
          )}
          {flags.length > 0 && (
            <div>
              <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden /> Worth a look
              </h3>
              <ul className="space-y-2">
                {flags.map((flag) => (
                  <li key={`${flag.kind}-${flag.nodeId}-${flag.title}`} className="text-sm">
                    <span className="font-medium">{flag.title}</span>
                    <span className="block text-xs text-muted-foreground">{flag.detail}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
