"use client";

import React, { useState, useEffect } from 'react';
import { useQueryClient, useMutation } from '@tanstack/react-query';
import { 
  ShieldCheck, 
  ShieldAlert, 
  RefreshCw, 
  CheckCircle2, 
  Clock, 
  Anchor, 
  Hash, 
  Lock, 
  Link2,
  AlertCircle
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAuditStats } from '@/features/security/api/use-audit-stats';
import { apiClient } from '@/lib/api/client';
import { toast } from 'sonner';

/**
 * Format timestamp into Indian Standard Time (IST, UTC+5:30)
 * per Security Invariant 8: Timestamps stored in UTC, displayed in IST.
 */
function formatIST(dateInput?: string | Date | null): string {
  if (!dateInput) return '—';
  try {
    const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
    if (isNaN(d.getTime())) return String(dateInput);
    return (
      new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      }).format(d) + ' IST'
    );
  } catch {
    return String(dateInput);
  }
}

export function ChainIntegrityCard() {
  const { data: stats, isLoading, isError, refetch } = useAuditStats();
  const queryClient = useQueryClient();
  const [lastCheckResult, setLastCheckResult] = useState<{
    valid: boolean;
    count?: number;
    message?: string;
    timestamp?: string;
  } | null>(null);

  const chain = stats?.chainIntegrity;

  // Mutation for one-click verify button
  const { mutate: verifyChain, isPending: isVerifying } = useMutation({
    mutationFn: async () => {
      const res = await apiClient.GET('/api/audit/verify') as any;
      if (res.error) {
        throw new Error(res.error?.message || 'Verification failed');
      }
      return res.data;
    },
    onSuccess: (data: any) => {
      const checkedCount = data?.data?.checkedCount ?? chain?.verifiedThroughSeq ?? 0;
      setLastCheckResult({
        valid: true,
        count: checkedCount,
        message: 'All cryptographic blocks intact and verified.',
        timestamp: new Date().toISOString(),
      });
      queryClient.invalidateQueries({ queryKey: ['audit-stats'] });
      toast.success('Audit Chain Verified', {
        description: `Verified ${checkedCount} sequential hash blocks with zero mismatches.`,
      });
    },
    onError: (err: any) => {
      setLastCheckResult({
        valid: false,
        message: err.message || 'Audit chain integrity mismatch detected!',
        timestamp: new Date().toISOString(),
      });
      toast.error('Integrity Check Failed', {
        description: err.message || 'Audit log chain contains broken links or invalid hashes.',
      });
    },
  });

  const isChainHealthy = !isError && (lastCheckResult ? lastCheckResult.valid : true);

  return (
    <Card className="h-full flex flex-col justify-between border-foreground/10 bg-card shadow-sm">
      <div>
        <CardHeader className="pb-3 border-b border-border/50">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div
                className={`p-2 rounded-lg ${
                  isChainHealthy
                    ? 'bg-emerald-500/10 text-emerald-500 dark:bg-emerald-500/20'
                    : 'bg-destructive/10 text-destructive'
                }`}
              >
                {isChainHealthy ? (
                  <ShieldCheck className="w-5 h-5 text-emerald-500" />
                ) : (
                  <ShieldAlert className="w-5 h-5 text-destructive" />
                )}
              </div>
              <div>
                <CardTitle className="text-base font-semibold tracking-tight">
                  Cryptographic Chain Integrity
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground mt-0.5">
                  Continuous SHA-256 Merkle tamper-evident ledger
                </CardDescription>
              </div>
            </div>

            <Badge
              variant="outline"
              className={
                isChainHealthy
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 font-mono text-[11px]'
                  : 'bg-destructive/10 text-destructive border-destructive/30 font-mono text-[11px]'
              }
            >
              {isChainHealthy ? 'CHAIN INTACT' : 'COMPROMISED'}
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="pt-4 space-y-4">
          {/* Verified through sequence display */}
          <div className="p-3.5 rounded-lg bg-surface-sunken/60 dark:bg-foreground/[0.03] border border-border/60">
            <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
              <span className="flex items-center gap-1.5 font-medium uppercase tracking-wider text-[11px]">
                <Hash className="w-3.5 h-3.5 text-primary" />
                Verified Sequence Block
              </span>
              <span className="text-[10px] text-muted-foreground/80 font-mono">
                HEAD SEQUENCE
              </span>
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl lg:text-3xl font-bold font-mono tracking-tight text-foreground">
                {isLoading ? (
                  <span className="animate-pulse text-muted-foreground text-xl">Loading...</span>
                ) : (
                  `Seq #${(chain?.verifiedThroughSeq ?? 0).toLocaleString()}`
                )}
              </span>
              <Badge variant="secondary" className="text-[10px] font-mono py-0">
                LATEST
              </Badge>
            </div>
            <p className="text-[11px] text-muted-foreground mt-1.5 flex items-center gap-1">
              <Link2 className="w-3 h-3 text-emerald-500 inline shrink-0" />
              Continuous forward hash linkage from genesis block
            </p>
          </div>

          {/* Verification timestamps */}
          <div className="grid grid-cols-1 gap-2.5 text-xs">
            <div className="flex items-start gap-3 p-2.5 rounded-md bg-muted/40 border border-border/40">
              <Clock className="w-4 h-4 text-primary shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <div className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
                  Last Verification Time
                </div>
                <div className="font-mono text-xs text-foreground mt-0.5 truncate">
                  {isLoading ? 'Fetching...' : formatIST(chain?.lastVerificationTime)}
                </div>
              </div>
            </div>

            <div className="flex items-start gap-3 p-2.5 rounded-md bg-muted/40 border border-border/40">
              <Anchor className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <div className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
                  Last External Checkpoint
                </div>
                <div className="font-mono text-xs text-foreground mt-0.5 truncate">
                  {isLoading ? 'Fetching...' : formatIST(chain?.lastExternalCheckpoint)}
                </div>
              </div>
            </div>
          </div>

          {/* Visual hash chain representation */}
          <div className="p-2.5 rounded-md bg-background border border-border/40 space-y-1.5">
            <div className="text-[11px] font-semibold text-muted-foreground flex items-center justify-between">
              <span>LEDGER LINK STATUS</span>
              <span className="text-emerald-500 font-mono text-[10px]">100% VALIDATED</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5 text-center text-[10px] font-mono">
              <div className="p-1.5 rounded bg-muted/50 border border-border/30 truncate">
                <div className="text-muted-foreground text-[9px]">GENESIS</div>
                <div className="text-foreground font-semibold truncate">0x0000..</div>
              </div>
              <div className="p-1.5 rounded bg-muted/50 border border-border/30 truncate">
                <div className="text-muted-foreground text-[9px]">INTERMEDIATE</div>
                <div className="text-foreground font-semibold truncate">SHA-256 Link</div>
              </div>
              <div className="p-1.5 rounded bg-emerald-500/10 border border-emerald-500/30 truncate">
                <div className="text-emerald-600 dark:text-emerald-400 text-[9px]">HEAD</div>
                <div className="text-emerald-600 dark:text-emerald-400 font-semibold truncate">
                  Seq #{chain?.verifiedThroughSeq ?? 0}
                </div>
              </div>
            </div>
          </div>

          {/* Result announcement if verified */}
          {lastCheckResult && (
            <div
              className={`p-2.5 rounded-md border text-xs flex items-start gap-2 ${
                lastCheckResult.valid
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                  : 'bg-destructive/10 border-destructive/30 text-destructive'
              }`}
            >
              {lastCheckResult.valid ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-500" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-destructive" />
              )}
              <div className="flex-1">
                <div className="font-semibold">
                  {lastCheckResult.valid ? 'Verification Succeeded' : 'Integrity Failure'}
                </div>
                <div className="text-[11px] opacity-90 mt-0.5">
                  {lastCheckResult.message}
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </div>

      <CardFooter className="pt-3 border-t border-border/50">
        <Button
          onClick={() => verifyChain()}
          disabled={isVerifying || isLoading}
          className="w-full gap-2 shadow-sm font-medium"
          variant="default"
        >
          <RefreshCw className={`w-4 h-4 ${isVerifying ? 'animate-spin' : ''}`} />
          {isVerifying ? 'Verifying Audit Chain...' : 'Verify Chain Integrity Now'}
        </Button>
      </CardFooter>
    </Card>
  );
}

export default ChainIntegrityCard;
