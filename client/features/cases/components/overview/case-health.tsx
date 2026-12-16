'use client';

import React from 'react';
import { Activity } from 'lucide-react';
import type { CaseOverviewData } from '../../api/case-overview';
import { humanise } from '../../lib/format';
import { Note, Panel } from '../states';

export interface CaseHealthProps {
  evidence: CaseOverviewData['evidence'];
  pendingReviews: number | null;
}

export function CaseHealth({ evidence, pendingReviews }: CaseHealthProps) {
  return (
    <Panel title="Evidence and reviews" icon={<Activity className="w-4 h-4 text-primary" />}>
      <div className="space-y-2">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Evidence files</h4>
        {evidence === null ? (
          <Note>Your role cannot see evidence.</Note>
        ) : evidence.total === 0 ? (
          <Note>No evidence has been uploaded to this case.</Note>
        ) : (
          <dl className="text-xs space-y-1">
            <div className="flex justify-between font-semibold text-foreground">
              <dt>Total</dt>
              <dd>{evidence.total}</dd>
            </div>
            {Object.entries(evidence.byStatus).map(([status, count]) => (
              <div key={status} className="flex justify-between text-muted-foreground">
                <dt>{humanise(status)}</dt>
                <dd>{count}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>

      <div className="space-y-1 border-t border-border/40 pt-3">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Identity match reviews</h4>
        {pendingReviews === null ? (
          <Note>Your role cannot see reviews.</Note>
        ) : (
          <p className="text-xs text-foreground">{pendingReviews} pending</p>
        )}
      </div>

      <div className="border-t border-border/40 pt-3">
        <Note>Task tracking and processing service health are not available on this screen yet.</Note>
      </div>
    </Panel>
  );
}
