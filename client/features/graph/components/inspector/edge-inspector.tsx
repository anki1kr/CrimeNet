'use client';

import React from 'react';
import { Share2, X } from 'lucide-react';
import type { GraphInspectorEdge } from '../../types';
import { formatGraphIST, truncateHash, getReliabilityMeta } from '../../utils';

export interface EdgeInspectorProps {
  edge: GraphInspectorEdge;
  onClose?: () => void;
  className?: string;
}

export function EdgeInspector({ edge, onClose, className = '' }: EdgeInspectorProps) {
  const relMeta = getReliabilityMeta(edge.reliability);

  return (
    <div
      className={`flex flex-col h-full rounded-xl border bg-card p-4 shadow-sm text-card-foreground overflow-y-auto ${className}`}
      data-testid="graph-inspector-edge"
    >
      <div className="flex items-center justify-between border-b pb-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Share2 className="h-4 w-4" />
          </div>
          <div>
            <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
              Edge Inspector
            </span>
            <h3 className="font-semibold text-sm leading-none">{edge.type}</h3>
          </div>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 hover:bg-muted text-muted-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="mt-4 flex flex-col gap-3 text-xs">
        <div className="rounded-lg bg-muted/40 p-3 border">
          <span className="text-[10px] text-muted-foreground uppercase font-medium">
            Connected Nodes
          </span>
          <div className="mt-1 flex items-center justify-between font-mono">
            <span className="font-medium text-foreground">{edge.sourceLabel}</span>
            <span className="text-muted-foreground">→</span>
            <span className="font-medium text-foreground">{edge.targetLabel}</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 text-[11px]">
          <div className="rounded border p-2">
            <span className="text-muted-foreground block text-[10px]">Occurred At</span>
            <span className="font-mono font-medium">{formatGraphIST(edge.occurredAt)}</span>
          </div>
          <div className="rounded border p-2">
            <span className="text-muted-foreground block text-[10px]">Confidence</span>
            <span className="font-mono font-medium">
              {Math.round(edge.confidenceScore * 100)}%
            </span>
          </div>
        </div>

        <div className="rounded border p-2">
          <span className="text-muted-foreground block text-[10px]">Reliability</span>
          <span
            className={`inline-block mt-0.5 px-2 py-0.5 rounded text-[11px] font-medium border ${relMeta.badgeClass}`}
          >
            {relMeta.label}
          </span>
        </div>

        {edge.provenance && (
          <div className="rounded-lg border p-3 bg-muted/20">
            <span className="text-[10px] text-muted-foreground uppercase font-semibold">
              Evidence Provenance
            </span>
            <div className="mt-1.5 flex flex-col gap-1 text-[11px]">
              <span className="font-medium">{edge.provenance.fileName}</span>
              <span className="font-mono text-[10px] text-muted-foreground">
                SHA-256: {truncateHash(edge.provenance.sha256Hash, 8)}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
