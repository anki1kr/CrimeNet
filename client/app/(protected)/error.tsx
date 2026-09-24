// @ts-nocheck
'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  AlertOctagon,
  RotateCcw,
  Briefcase,
  ShieldAlert,
  Copy,
  Check,
  History,
  HelpCircle,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function ProtectedError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [showTechnical, setShowTechnical] = useState(false);
  const [requestId, setRequestId] = useState('');
  const [timestamp, setTimestamp] = useState('');

  useEffect(() => {
    // Generate request / tracking ID
    const randomHex = Math.random().toString(36).substring(2, 10).toUpperCase();
    const id = error?.digest ? `REQ-WS-${error.digest.slice(0, 8).toUpperCase()}` : `REQ-WS-${randomHex}`;
    setRequestId(id);
    setTimestamp(new Date().toISOString().replace('T', ' ').substring(0, 19) + ' UTC');
    console.error('[Sentinel-ProtectedWorkspaceError] Workspace fault:', error?.name, error?.digest);
  }, [error]);

  const handleCopy = () => {
    const report = `Incident ID: ${requestId}\nTimestamp: ${timestamp}\nError: ${error?.name || 'Error'}\nMessage: ${error?.message || 'Protected Workspace Exception'}\nDigest: ${error?.digest || 'None'}`;
    navigator.clipboard.writeText(report);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="w-full flex-1 flex flex-col items-center justify-center py-10 px-4 sm:px-6 select-none">
      <div className="w-full max-w-2xl space-y-6">
        {/* Security Classification Ribbon */}
        <div className="flex items-center justify-between border-b border-border pb-2.5 font-mono text-xs text-muted-foreground uppercase tracking-widest">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-destructive animate-pulse" />
            <span className="text-foreground font-semibold">SENTINEL-WORKSPACE // INTEGRITY FAULT</span>
          </div>
          <span className="px-2 py-0.5 rounded border border-destructive/30 bg-destructive/10 text-destructive font-bold text-[11px]">
            RESTRICTED ENVIRONMENT
          </span>
        </div>

        {/* Sentinel Error Card */}
        <div className="rounded-xl border border-border bg-card/80 backdrop-blur-sm p-6 sm:p-8 space-y-6 shadow-xl">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-destructive/10 border border-destructive/20 text-destructive shadow-inner">
              <AlertOctagon className="h-8 w-8" />
            </div>
            <div className="space-y-1">
              <h1 className="text-2xl font-bold tracking-tight text-foreground font-sans">
                Workspace Operation Failed
              </h1>
              <p className="text-sm text-muted-foreground leading-relaxed">
                An anomaly interrupted data resolution in this investigative module. Case graphs, CDR logs, or intelligence queries could not complete securely. No data corruption has occurred.
              </p>
            </div>
          </div>

          {/* Diagnostic Box */}
          <div className="rounded-lg border border-border bg-surface-sunken/70 p-4 space-y-3 font-mono text-xs">
            <div className="flex items-center justify-between text-muted-foreground border-b border-border/50 pb-2">
              <span className="font-semibold text-foreground/80 uppercase tracking-wider">
                Session Audit Snapshot
              </span>
              <span className="text-destructive font-semibold">STATUS: INTERRUPTED</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-muted-foreground">
              <div>
                <span className="text-foreground/50 block text-[10px] uppercase">Exception Code</span>
                <span className="text-foreground font-medium">PROTECTED_WORKSPACE_FAULT</span>
              </div>
              <div>
                <span className="text-foreground/50 block text-[10px] uppercase">Timestamp (UTC)</span>
                <span className="text-foreground font-medium">{timestamp || 'RECORDING...'}</span>
              </div>
              <div className="sm:col-span-2 flex items-center justify-between bg-background/70 p-2.5 rounded border border-border/80">
                <div>
                  <span className="text-foreground/50 block text-[10px] uppercase">Incident Tracking ID</span>
                  <span className="text-primary font-bold text-xs select-all">{requestId || 'PENDING...'}</span>
                </div>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="flex items-center gap-1.5 px-2.5 py-1 text-xs rounded bg-surface-elevated hover:bg-border/60 border border-border transition-colors text-foreground"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-500" />
                      <span className="text-emerald-500 font-sans">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span className="font-sans">Copy ID</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Diagnostic Drawer */}
            <div className="pt-2 border-t border-border/50">
              <button
                type="button"
                onClick={() => setShowTechnical(!showTechnical)}
                className="flex items-center justify-between w-full text-[11px] text-muted-foreground hover:text-foreground transition-colors"
              >
                <span>{showTechnical ? 'Hide Anomaly Diagnostics' : 'View Anomaly Diagnostics'}</span>
                {showTechnical ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              </button>
              {showTechnical && (
                <div className="mt-2 p-2.5 rounded bg-background border border-border text-[11px] text-foreground/80 overflow-x-auto whitespace-pre-wrap max-h-28">
                  {error?.name}: {error?.message || 'Workspace execution interrupted by unhandled component state.'}
                  {'\n'}Digest: {error?.digest || 'None provided'}
                </div>
              )}
            </div>
          </div>

          {/* Next Steps */}
          <div className="space-y-3">
            <h2 className="text-xs font-mono font-semibold uppercase tracking-wider text-muted-foreground">
              Workspace Recovery Options
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Button
                onClick={() => reset()}
                className="w-full justify-start gap-2 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Retry Workspace Action</span>
              </Button>

              <Button
                asChild
                variant="outline"
                className="w-full justify-start gap-2 border-border hover:bg-muted h-10 px-4"
              >
                <Link href="/cases">
                  <Briefcase className="h-4 w-4" />
                  <span>Return to Cases Workbench</span>
                </Link>
              </Button>

              <Button
                asChild
                variant="outline"
                className="w-full justify-start gap-2 border-border hover:bg-muted h-10 px-4"
              >
                <Link href="/ledger">
                  <History className="h-4 w-4" />
                  <span>Inspect Audit Ledger</span>
                </Link>
              </Button>

              <Button
                variant="outline"
                onClick={() => window.location.reload()}
                className="w-full justify-start gap-2 border-border hover:bg-muted h-10 px-4"
              >
                <ShieldAlert className="h-4 w-4" />
                <span>Reload Active Module</span>
              </Button>
            </div>
          </div>

          {/* Footer note */}
          <div className="pt-2 border-t border-border/50 flex items-center justify-between text-[11px] font-mono text-muted-foreground">
            <span>AUDIT POLICY ENFORCED</span>
            <span>CRIMENET SENTINEL</span>
          </div>
        </div>
      </div>
    </div>
  );
}
