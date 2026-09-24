// @ts-nocheck
'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ShieldBan,
  ArrowLeft,
  Briefcase,
  Copy,
  Check,
  Send,
  Lock,
  FileCheck2,
  AlertTriangle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';

export interface Error403Props {
  requestId?: string;
  resourceName?: string;
  requiredRole?: string;
  caseId?: string;
  message?: string;
  onRequestElevation?: (reason?: string) => Promise<void> | void;
  className?: string;
}

export function Error403({
  requestId: initialRequestId,
  resourceName = 'Restricted Intelligence Dossier',
  requiredRole = 'INSPECTOR / SUPERVISOR',
  caseId,
  message,
  onRequestElevation,
  className = '',
}: Error403Props) {
  const router = useRouter();
  const [requestId, setRequestId] = useState(initialRequestId || '');
  const [copied, setCopied] = useState(false);
  const [elevationRequested, setElevationRequested] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [timestamp, setTimestamp] = useState('');

  useEffect(() => {
    if (!requestId) {
      const hex = Math.random().toString(36).substring(2, 10).toUpperCase();
      setRequestId(`REQ-403-${hex}`);
    }
    setTimestamp(new Date().toISOString().replace('T', ' ').substring(0, 19) + ' UTC');
  }, [requestId]);

  const handleCopy = () => {
    navigator.clipboard.writeText(requestId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleRequestElevation = async () => {
    setIsSubmitting(true);
    try {
      if (onRequestElevation) {
        await onRequestElevation(`Access request for ${resourceName} [${requestId}]`);
      } else {
        // Simulated elevation request recording to audit trail
        await new Promise((res) => setTimeout(res, 800));
      }
      setElevationRequested(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className={`min-h-[70vh] w-full flex flex-col items-center justify-center p-4 sm:p-6 lg:p-8 select-none ${className}`}
    >
      <div className="w-full max-w-xl space-y-6">
        {/* Security Classification Ribbon */}
        <div className="flex items-center justify-between border-b border-border/80 pb-2.5 font-mono text-xs text-muted-foreground uppercase tracking-wider">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-threat animate-ping" />
            <span className="text-foreground font-semibold">SENTINEL-RBAC // ACCESS_DENIED</span>
          </div>
          <span className="px-2 py-0.5 rounded border border-threat/40 bg-threat/10 text-threat text-[11px] font-bold">
            RESTRICTED 403 FORBIDDEN
          </span>
        </div>

        {/* Sentinel Forbidden Card */}
        <div className="rounded-xl border border-border bg-card/85 backdrop-blur-md shadow-2xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-threat/15 border border-threat/30 text-threat shadow-inner">
              <ShieldBan className="h-8 w-8" />
            </div>
            <div className="space-y-1">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground font-sans">
                Clearance Insufficient
              </h1>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {message ||
                  'Access Denied: Your assigned role or clearance badge does not authorize inspection of this classified intelligence node or case boundary.'}
              </p>
            </div>
          </div>

          {/* Diagnostic Context Table */}
          <div className="rounded-lg border border-border bg-surface-sunken/80 p-4 space-y-3 font-mono text-xs">
            <div className="flex items-center justify-between text-muted-foreground border-b border-border/50 pb-2">
              <span className="font-semibold text-foreground/80 uppercase tracking-wider">
                Access Control Evaluation
              </span>
              <span className="text-threat font-bold">POLICY: DENY-BY-DEFAULT</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-muted-foreground">
              <div>
                <span className="text-foreground/50 block text-[10px] uppercase">Target Resource</span>
                <span className="text-foreground font-medium truncate block" title={resourceName}>
                  {resourceName}
                </span>
              </div>
              <div>
                <span className="text-foreground/50 block text-[10px] uppercase">Required Clearance</span>
                <span className="text-amber-500 font-medium">{requiredRole}</span>
              </div>
              {caseId && (
                <div>
                  <span className="text-foreground/50 block text-[10px] uppercase">Associated Case ID</span>
                  <span className="text-foreground font-medium">{caseId}</span>
                </div>
              )}
              <div>
                <span className="text-foreground/50 block text-[10px] uppercase">Incident Timestamp</span>
                <span className="text-foreground font-medium">{timestamp || 'RECORDING...'}</span>
              </div>
              <div className="sm:col-span-2 flex items-center justify-between bg-background/80 p-2.5 rounded border border-border/80">
                <div>
                  <span className="text-foreground/50 block text-[10px] uppercase">Audit Tracking / Request ID</span>
                  <span className="text-primary font-bold text-xs select-all">{requestId}</span>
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

            {/* Audit compliance notice */}
            <div className="pt-2 border-t border-border/50 text-[11px] text-muted-foreground/90 flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5 text-threat shrink-0" />
              <span>This access barrier event has been recorded in the immutable audit trail.</span>
            </div>
          </div>

          {/* Action Options */}
          <div className="space-y-3">
            <h2 className="text-xs font-mono font-semibold uppercase tracking-wider text-muted-foreground">
              Authorized Operational Next Steps
            </h2>

            {elevationRequested ? (
              <div className="p-3.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 flex items-center gap-3 text-xs font-mono">
                <FileCheck2 className="h-5 w-5 shrink-0" />
                <div>
                  <span className="font-bold block">Access Elevation Request Submitted</span>
                  <span className="text-[11px] text-emerald-300/80">
                    A notification was dispatched to the Case Supervisor. You will be alerted upon approval.
                  </span>
                </div>
              </div>
            ) : null}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {!elevationRequested && (
                <Button
                  onClick={handleRequestElevation}
                  disabled={isSubmitting}
                  className="w-full justify-start gap-2 bg-threat text-white hover:bg-threat/90 h-10 px-4"
                >
                  <Send className="h-4 w-4" />
                  <span>{isSubmitting ? 'Transmitting Request...' : 'Request Clearance Elevation'}</span>
                </Button>
              )}

              <Button
                asChild
                className={`w-full justify-start gap-2 h-10 px-4 ${elevationRequested ? 'bg-primary text-primary-foreground hover:bg-primary/90' : 'variant-default'}`}
              >
                <Link href="/cases">
                  <Briefcase className="h-4 w-4" />
                  <span>Return to Cases Workbench</span>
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
                <Link href="/ledger">
                  <AlertTriangle className="h-4 w-4" />
                  <span>View Security Ledger</span>
                </Link>
              </Button>
            </div>
          </div>

          {/* Footer Note */}
          <div className="pt-2 border-t border-border/50 flex items-center justify-between text-[11px] font-mono text-muted-foreground">
            <span>CJIS & CHAIN-OF-CUSTODY RESTRICTED</span>
            <span>CRIMENET SENTINEL</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Error403;
