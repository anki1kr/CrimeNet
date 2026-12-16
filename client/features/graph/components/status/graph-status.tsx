"use client";

import React from 'react';
import { DATASET_LABELS, type CaseGraph } from '../../api/use-case-graph';

interface GraphStatusProps {
  data: CaseGraph;
  nodeCount: number;
  undrawable: number;
}

/** Says what is loading, what failed and what is missing. A failure is never shown as "no links". */
export function GraphStatus({ data, nodeCount, undrawable }: GraphStatusProps) {
  const names = Object.keys(DATASET_LABELS) as (keyof CaseGraph)[];
  const failed = names.filter((name) => data[name].status === 'error');
  const loading = names.some((name) => data[name].status === 'loading');
  const computing = names.filter((name) => data[name].status === 'computing');
  const truncated =
    data.edges.status === 'ready' &&
    Boolean(data.edges.data.nextCursor?.callCursor || data.edges.data.nextCursor?.txnCursor);
  const nothing = nodeCount === 0 && !loading && failed.length === 0 && computing.length === 0 && undrawable === 0;

  return (
    <div className="space-y-2 text-sm">
      {loading && <p role="status">Loading the link chart...</p>}
      {failed.length > 0 && (
        <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 p-3">
          <p className="font-semibold text-destructive">
            {nodeCount === 0 ? 'Could not load the link chart.' : 'The chart is incomplete.'}
          </p>
          <ul className="my-1 text-xs">
            {failed.map((name) => {
              const dataset = data[name];
              return (
                <li key={name}>
                  {DATASET_LABELS[name]}: {dataset.status === 'error' ? dataset.message : ''}
                </li>
              );
            })}
          </ul>
          <button
            type="button"
            className="rounded border bg-background px-3 py-1 text-xs"
            onClick={() => failed.forEach((name) => data[name].retry())}
          >
            Try again
          </button>
        </div>
      )}
      {computing.length > 0 && (
        <p role="status" className="text-xs text-muted-foreground">
          Still being computed: {computing.map((name) => DATASET_LABELS[name]).join(', ')}. This page checks again
          automatically.
        </p>
      )}
      {truncated && (
        <p className="text-xs text-muted-foreground">
          Only the 50 most recent calls and 50 most recent transactions are shown.
        </p>
      )}
      {undrawable > 0 && (
        <p className="text-xs text-muted-foreground">
          {undrawable} {undrawable === 1 ? 'record is' : 'records are'} not drawn because one end was never identified.
        </p>
      )}
      {nothing && <p>No links are recorded for this case yet.</p>}
    </div>
  );
}
