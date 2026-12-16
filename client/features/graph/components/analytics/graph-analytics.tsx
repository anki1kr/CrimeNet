"use client";

import React from 'react';
import { DATASET_LABELS, type CaseGraph, type Explained } from '../../api/use-case-graph';

/** The state of each analysis, and what the server said about its findings. */
export function GraphAnalytics({ graph }: { graph: CaseGraph }) {
  const rows: { key: keyof CaseGraph; findings: Explained<unknown>[] }[] = [
    { key: 'centrality', findings: graph.centrality.status === 'ready' ? graph.centrality.data : [] },
    { key: 'communities', findings: graph.communities.status === 'ready' ? graph.communities.data : [] },
    { key: 'predictions', findings: graph.predictions.status === 'ready' ? graph.predictions.data : [] },
    { key: 'anomalies', findings: graph.anomalies.status === 'ready' ? graph.anomalies.data.transactionAnomalies : [] },
  ];

  return (
    <section aria-label="Analysis" className="space-y-2 rounded-xl border bg-card p-3 text-xs">
      <h3 className="text-sm font-semibold">Analysis</h3>
      {rows.map(({ key, findings }) => {
        const dataset = graph[key];
        return (
          <div key={key}>
            {dataset.status === 'ready' && findings.length > 0 ? (
              <details>
                <summary className="cursor-pointer font-medium">
                  {DATASET_LABELS[key]}: {findings.length}
                </summary>
                <ul className="mt-1 max-h-40 list-disc space-y-1 overflow-y-auto pl-4 text-muted-foreground">
                  {findings.slice(0, 20).map((finding, index) => (
                    <li key={index}>{finding.explanation}</li>
                  ))}
                </ul>
                {findings.length > 20 && <p className="mt-1 text-muted-foreground">First 20 shown.</p>}
              </details>
            ) : (
              <p>
                <span className="font-medium">{DATASET_LABELS[key]}: </span>
                <span className={dataset.status === 'error' ? 'text-destructive' : 'text-muted-foreground'}>
                  {dataset.status === 'loading' && 'loading...'}
                  {dataset.status === 'computing' && 'being computed'}
                  {dataset.status === 'error' && `not loaded (${dataset.message})`}
                  {dataset.status === 'ready' && 'none found'}
                </span>
              </p>
            )}
          </div>
        );
      })}
    </section>
  );
}
