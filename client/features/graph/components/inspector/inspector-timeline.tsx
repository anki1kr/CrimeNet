'use client';

import React, { useState } from 'react';
import type { GraphTimelineEvent } from '../../types';
import { formatGraphIST, formatINR, getReliabilityMeta } from '../../utils';

export interface InspectorTimelineProps {
  timeline: GraphTimelineEvent[];
}

export function InspectorTimeline({ timeline }: InspectorTimelineProps) {
  const [timelineFilter, setTimelineFilter] = useState<string>('ALL');

  const filteredTimeline =
    timelineFilter === 'ALL'
      ? timeline
      : timeline.filter((e) =>
          timelineFilter === 'CALLS'
            ? e.type === 'CALL_RECORD'
            : timelineFilter === 'MONEY'
            ? e.type === 'TRANSACTION'
            : e.type !== 'CALL_RECORD' && e.type !== 'TRANSACTION'
        );

  return (
    <div className="flex flex-col gap-2.5">
      {/* Timeline Filter Chips */}
      <div className="flex items-center gap-1 text-[10px]">
        {['ALL', 'CALLS', 'MONEY', 'OTHER'].map((filterKey) => (
          <button
            key={filterKey}
            type="button"
            onClick={() => setTimelineFilter(filterKey)}
            className={`rounded-md px-2 py-0.5 font-medium transition ${
              timelineFilter === filterKey
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted text-muted-foreground hover:bg-muted/80'
            }`}
          >
            {filterKey}
          </button>
        ))}
      </div>

      {/* Events Vertical Stream */}
      <div className="relative pl-3 border-l-2 border-border/80 space-y-3 mt-1">
        {filteredTimeline.map((evt) => {
          const relMeta = getReliabilityMeta(evt.reliability);
          return (
            <div key={evt.id} className="relative group">
              <div className="absolute -left-[19px] top-1 h-3 w-3 rounded-full border-2 border-background bg-primary" />
              <div className="rounded-lg border bg-background/80 p-2.5 shadow-2xs">
                <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                  <span className="font-mono">{formatGraphIST(evt.occurredAt)}</span>
                  <span className={`px-1.5 py-0.2 rounded font-medium border ${relMeta.badgeClass}`}>
                    {relMeta.label}
                  </span>
                </div>
                <h5 className="font-semibold text-xs mt-1 text-foreground">
                  {evt.title}
                </h5>
                <p className="text-[11px] text-muted-foreground mt-0.5 leading-snug">
                  {evt.description}
                </p>
                {(evt.amount || evt.counterpartLabel || evt.location) && (
                  <div className="mt-2 flex flex-wrap gap-2 text-[10px] font-mono bg-muted/40 p-1.5 rounded">
                    {evt.amount && (
                      <span className="font-bold text-emerald-600 dark:text-emerald-400">
                        {formatINR(evt.amount)}
                      </span>
                    )}
                    {evt.counterpartLabel && (
                      <span className="text-muted-foreground">
                        With: {evt.counterpartLabel}
                      </span>
                    )}
                    {evt.location && (
                      <span className="text-muted-foreground">
                        Loc: {evt.location}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
