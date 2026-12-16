"use client";

import React from 'react';
import { EmptyState } from '@/components/sentinel/core/empty-state';
import { StatusPill } from '@/components/sentinel/core/status-pill';
import type { MergeRecord } from '../api/types';

export function MergeHistory({ merges }: { merges: MergeRecord[] }) {
  if (merges.length === 0) {
    return <EmptyState title="No merge history" description="No merge of this record is visible in cases you can read." />;
  }
  return (
    <div className="space-y-3">
      <p className="text-xs text-foreground/60">Reversing a merge is not available on this screen yet.</p>
      <ul className="space-y-3">
        {merges.map((merge) => (
          <li key={merge.id} className="space-y-2 rounded-xl border border-foreground/15 bg-background p-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold text-foreground">
                {merge.sourceName ?? 'Name not shown'} merged into {merge.targetName ?? 'Name not shown'}
              </p>
              <StatusPill status={merge.undoneAt ? 'warning' : 'success'} label={merge.undoneAt ? 'UNDONE' : 'ACTIVE'} />
            </div>
            <p className="text-xs text-foreground/60">
              {merge.mergedAt.slice(0, 10)} by {merge.mergedByName}
              {merge.undoneAt ? ` · undone ${merge.undoneAt.slice(0, 10)}` : ''}
            </p>
            <p className="text-xs text-foreground/80">Reason: {merge.reason ?? 'Not recorded'}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default MergeHistory;
