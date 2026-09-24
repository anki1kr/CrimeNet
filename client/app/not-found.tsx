// @ts-nocheck
'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  FileQuestion,
  ArrowLeft,
  LayoutDashboard,
  ShieldAlert,
  Search,
  Copy,
  Check,
  RotateCcw,
} from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  const router = useRouter();
  const [requestId, setRequestId] = useState('');
  const [copied, setCopied] = useState(false);
  const [timestamp, setTimestamp] = useState('');

  useEffect(() => {
    // Generate a deterministic or random incident request ID
    const randomHex = Math.random().toString(36).substring(2, 10).toUpperCase();
    setRequestId(`REQ-404-${randomHex}`);
    setTimestamp(new Date().toISOString().replace('T', ' ').substring(0, 19) + ' UTC');
  }, []);

  const handleCopy = () => {
    if (!requestId) return;
    navigator.clipboard.writeText(requestId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen w-full bg-background flex flex-col items-center justify-center p-4 sm:p-6 lg:p-8 selection:bg-primary/20 selection:text-primary">
      {/* Background Grid Pattern */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,oklch(0.25_0.02_260/0.15)_1px,transparent_1px),linear-gradient(to_bottom,oklch(0.25_0.02_260/0.15)_1px,transparent_1px)] bg-[size:32px_32px] pointer-events-none" />

      <div className="relative z-10 w-full max-w-2xl">
        {/* Top Classification & Status Header */}
        <div className="flex items-center justify-between border-b border-border/80 pb-3 mb-6 font-mono text-xs uppercase tracking-widest text-muted-foreground">
          <div className="flex items-center gap-2">
            <span className="inline-block h-2 w-2 rounded-full bg-amber-500 animate-pulse" />
            <span className="text-foreground font-semibold">SENTINEL-DEFENSE // DISPATCH</span>
          </div>
          <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-attention/30 bg-attention/10 text-attention text-[11px] font-bold">
            <ShieldAlert className="h-3.5 w-3.5" />
            <span>404: RESOURCE_MISSING</span>
          </div>
        </div>

        {/* Main Card */}
        <div className="rounded-xl border border-border bg-card/70 backdrop-blur-md shadow-2xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-attention/10 border border-attention/20 text-attention shadow-inner">
              <FileQuestion className="h-8 w-8" />
            </div>
            <div className="space-y-1">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground font-sans">
                Target Record Not Located
              </h1>
              <p className="text-sm text-muted-foreground leading-relaxed">
                The requested case dossier, intelligence entity, or operational endpoint could not be found. It may have been archived, transferred to another jurisdiction, or removed under strict custody protocol.
              </p>
            </div>
          </div>

          {/* Diagnostic & Audit Metadata Box */}
          <div className="rounded-lg border border-border/70 bg-surface-sunken/60 p-4 space-y-3 font-mono text-xs">
            <div className="flex items-center justify-between text-muted-foreground border-b border-border/40 pb-2">
              <span className="font-semibold text-foreground/80 uppercase tracking-wider">
                Telemetry & Audit Record
              </span>
              <span>CLASSIFICATION: ROUTINE</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-muted-foreground">
              <div>
                <span className="text-foreground/50 block text-[10px] uppercase">Incident Code</span>
                <span className="text-foreground font-medium">ERR_TARGET_NOT_FOUND (404)</span>
              </div>
              <div>
                <span className="text-foreground/50 block text-[10px] uppercase">Audit Timestamp</span>
                <span className="text-foreground font-medium">{timestamp || 'RECORDING...'}</span>
              </div>
              <div className="sm:col-span-2 flex items-center justify-between bg-background/60 p-2 rounded border border-border/60">
                <div>
                  <span className="text-foreground/50 block text-[10px] uppercase">Tracking / Request ID</span>
                  <span className="text-primary font-bold text-xs select-all">{requestId || 'GENERATING...'}</span>
                </div>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="flex items-center gap-1 px-2.5 py-1 text-xs rounded bg-surface-elevated hover:bg-border/60 border border-border transition-colors text-foreground"
                  title="Copy Request ID"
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
          </div>

          {/* Clear Next Steps */}
          <div className="space-y-3">
            <h2 className="text-xs font-mono font-semibold uppercase tracking-wider text-muted-foreground">
              Authorized Recovery Actions
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Button
                asChild
                className="w-full justify-start gap-2 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4"
              >
                <Link href="/cases">
                  <LayoutDashboard className="h-4 w-4" />
                  <span>Cases Workbench</span>
                </Link>
              </Button>

              <Button
                variant="outline"
                onClick={() => router.back()}
                className="w-full justify-start gap-2 border-border hover:bg-muted h-10 px-4"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Return to Previous Screen</span>
              </Button>

              <Button
                asChild
                variant="outline"
                className="w-full justify-start gap-2 border-border hover:bg-muted h-10 px-4"
              >
                <Link href="/graph">
                  <Search className="h-4 w-4" />
                  <span>Graph Intelligence Explorer</span>
                </Link>
              </Button>

              <Button
                variant="outline"
                onClick={() => window.location.reload()}
                className="w-full justify-start gap-2 border-border hover:bg-muted h-10 px-4"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Re-query Target Endpoint</span>
              </Button>
            </div>
          </div>

          {/* Footer Notice */}
          <div className="pt-2 border-t border-border/50 flex items-center justify-between text-[11px] font-mono text-muted-foreground">
            <span>CHAIN-OF-CUSTODY COMPLIANT</span>
            <span>CRIMENET SENTINEL v2.5</span>
          </div>
        </div>
      </div>
    </div>
  );
}
