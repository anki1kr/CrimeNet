'use client';

import React, { useState } from 'react';
import { Copy, Check, FileCheck2 } from 'lucide-react';
import type { GraphProvenance } from '../../types';
import { truncateHash, getReliabilityMeta } from '../../utils';

export interface InspectorProvenanceProps {
  provenance: GraphProvenance[];
}

export function InspectorProvenance({ provenance }: InspectorProvenanceProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  return (
    <div className="flex flex-col gap-2.5">
      {provenance.map((prov) => {
        const relMeta = getReliabilityMeta(prov.reliability);
        return (
          <div key={prov.id} className="rounded-lg border bg-background/80 p-3 flex flex-col gap-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold bg-muted uppercase tracking-wider">
                  {prov.sourceType}
                </span>
                <h5 className="font-medium text-xs mt-1 text-foreground leading-tight">
                  {prov.fileName}
                </h5>
              </div>
              <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium border ${relMeta.badgeClass}`}>
                {relMeta.label}
              </span>
            </div>

            {/* Cryptographic SHA-256 Hash */}
            <div className="rounded bg-muted/40 p-1.5 font-mono text-[10px] flex items-center justify-between">
              <span className="truncate text-muted-foreground">
                SHA: {truncateHash(prov.sha256Hash, 8)}
              </span>
              <button
                type="button"
                onClick={() => copyToClipboard(prov.sha256Hash, prov.id)}
                className="hover:text-foreground text-muted-foreground pl-1"
                title="Copy full SHA-256 hash"
              >
                {copiedKey === prov.id ? (
                  <Check className="h-3 w-3 text-emerald-500" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
              </button>
            </div>

            {/* Immutable Ledger Verification */}
            {prov.ledgerTxId && (
              <div className="flex items-center gap-1.5 text-[10px] text-emerald-600 dark:text-emerald-400 font-mono">
                <FileCheck2 className="h-3.5 w-3.5 shrink-0" />
                <span>Anchored on Ledger ({truncateHash(prov.ledgerTxId, 6)})</span>
              </div>
            )}

            {prov.extractedSnippet && (
              <blockquote className="border-l-2 border-primary/50 pl-2 text-[11px] text-muted-foreground italic">
                &quot;{prov.extractedSnippet}&quot;
              </blockquote>
            )}
          </div>
        );
      })}
    </div>
  );
}
