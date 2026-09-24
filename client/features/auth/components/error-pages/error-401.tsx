// @ts-nocheck
'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  LockKeyhole,
  LogIn,
  ArrowLeft,
  Copy,
  Check,
  ShieldAlert,
  UserCheck,
  RefreshCw,
} from 'lucide-react';
import { Button } from '@/components/ui/button';

export interface Error401Props {
  requestId?: string;
  returnUrl?: string;
  message?: string;
  onSignIn?: () => void;
  className?: string;
}

export function Error401({
  requestId: initialRequestId,
  returnUrl,
  message,
  onSignIn,
  className = '',
}: Error401Props) {
  const router = useRouter();
  const [requestId, setRequestId] = useState(initialRequestId || '');
  const [copied, setCopied] = useState(false);
  const [timestamp, setTimestamp] = useState('');

  useEffect(() => {
    if (!requestId) {
      const hex = Math.random().toString(36).substring(2, 10).toUpperCase();
      setRequestId(`REQ-401-${hex}`);
    }
    setTimestamp(new Date().toISOString().replace('T', ' ').substring(0, 19) + ' UTC');
  }, [requestId]);

  const handleCopy = () => {
    navigator.clipboard.writeText(requestId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const loginDestination = returnUrl
    ? `/login?returnUrl=${encodeURIComponent(returnUrl)}`
    : '/login';

  return (
    <div
      className={`min-h-[70vh] w-full flex flex-col items-center justify-center p-4 sm:p-6 lg:p-8 select-none ${className}`}
    >
      <div className="w-full max-w-xl space-y-6">
        {/* Security Classification Ribbon */}
        <div className="flex items-center justify-between border-b border-border/80 pb-2.5 font-mono text-xs text-muted-foreground uppercase tracking-wider">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-attention animate-pulse" />
            <span className="text-foreground font-semibold">SENTINEL-GATEWAY // AUTH_REQUIRED</span>
          </div>
          <span className="px-2 py-0.5 rounded border border-attention/30 bg-attention/10 text-attention text-[11px] font-bold">
            HTTP 401 UNAUTHORIZED
          </span>
        </div>

        {/* Sentinel Auth Card */}
        <div className="rounded-xl border border-border bg-card/85 backdrop-blur-md shadow-2xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-attention/15 border border-attention/30 text-attention shadow-inner">
              <LockKeyhole className="h-8 w-8" />
            </div>
            <div className="space-y-1">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground font-sans">
                Authentication Required
              </h1>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {message ||
                  'Your session token is missing, expired, or invalidated. Access to secure crime network records and real-time intelligence feeds requires verified credentials.'}
              </p>
            </div>
          </div>

          {/* Diagnostic & Tracking Box */}
          <div className="rounded-lg border border-border bg-surface-sunken/80 p-4 space-y-3 font-mono text-xs">
            <div className="flex items-center justify-between text-muted-foreground border-b border-border/50 pb-2">
              <span className="font-semibold text-foreground/80 uppercase tracking-wider">
                Security Gateway Context
              </span>
              <span className="text-attention">CLEARANCE: UNVERIFIED</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-muted-foreground">
              <div>
                <span className="text-foreground/50 block text-[10px] uppercase">Reason Code</span>
                <span className="text-foreground font-medium">SESSION_INVALID_OR_EXPIRED</span>
              </div>
              <div>
                <span className="text-foreground/50 block text-[10px] uppercase">Gateway Timestamp</span>
                <span className="text-foreground font-medium">{timestamp || 'RECORDING...'}</span>
              </div>
              <div className="sm:col-span-2 flex items-center justify-between bg-background/80 p-2.5 rounded border border-border/80">
                <div>
                  <span className="text-foreground/50 block text-[10px] uppercase">Trace Request ID</span>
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
          </div>

          {/* Next Steps */}
          <div className="space-y-3">
            <h2 className="text-xs font-mono font-semibold uppercase tracking-wider text-muted-foreground">
              Authentication Next Steps
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {onSignIn ? (
                <Button
                  onClick={onSignIn}
                  className="w-full justify-start gap-2 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4"
                >
                  <LogIn className="h-4 w-4" />
                  <span>Authenticate Session</span>
                </Button>
              ) : (
                <Button
                  asChild
                  className="w-full justify-start gap-2 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4"
                >
                  <Link href={loginDestination}>
                    <LogIn className="h-4 w-4" />
                    <span>Sign In to Continue</span>
                  </Link>
                </Button>
              )}

              <Button
                variant="outline"
                onClick={() => router.back()}
                className="w-full justify-start gap-2 border-border hover:bg-muted h-10 px-4"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Return to Previous Page</span>
              </Button>

              <Button
                asChild
                variant="outline"
                className="w-full justify-start gap-2 border-border hover:bg-muted h-10 px-4"
              >
                <Link href="/login?switch=true">
                  <UserCheck className="h-4 w-4" />
                  <span>Switch Investigator Account</span>
                </Link>
              </Button>

              <Button
                variant="outline"
                onClick={() => window.location.reload()}
                className="w-full justify-start gap-2 border-border hover:bg-muted h-10 px-4"
              >
                <RefreshCw className="h-4 w-4" />
                <span>Check Session State</span>
              </Button>
            </div>
          </div>

          {/* Footer Notice */}
          <div className="pt-2 border-t border-border/50 flex items-center justify-between text-[11px] font-mono text-muted-foreground">
            <span>ZERO-TRUST ENFORCEMENT</span>
            <span>CRIMENET AUTH GATEWAY</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Error401;
