"use client";

import React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CircleDashed, RefreshCw, ShieldAlert, ShieldCheck, WifiOff } from 'lucide-react';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useAuditStats } from '@/features/security/api/use-audit-stats';
import { apiClient } from '@/lib/api/client';

interface AuditCheck {
  status: 'valid' | 'invalid' | 'empty';
  checkedCount: number;
  invalidCount?: number;
  failures?: { seq: number; type: string }[];
  checkedAt: string;
}

function formatIST(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return `${new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'medium' }).format(date)} IST`;
}

async function runCheck(): Promise<AuditCheck> {
  const res = (await apiClient.GET('/api/audit/verify')) as { data?: { data?: AuditCheck }; error?: unknown };
  const check = res.data?.data;
  if (res.error || !check || !['valid', 'invalid', 'empty'].includes(check.status)) throw new Error('No answer');
  return check;
}

function describe(check: Omit<AuditCheck, 'failures'> | null, failed: boolean) {
  if (failed) return { icon: WifiOff, tone: 'text-foreground', title: 'Could not check', detail: 'The server did not answer, so nothing was verified.' };
  if (!check) return { icon: CircleDashed, tone: 'text-muted-foreground', title: 'Not checked yet', detail: 'Run a check to recompute every hash in the audit log.' };
  const when = formatIST(check.checkedAt);
  if (check.status === 'empty') return { icon: CircleDashed, tone: 'text-muted-foreground', title: 'The audit log is empty', detail: `Checked ${when}.` };
  return check.status === 'valid'
    ? { icon: ShieldCheck, tone: 'text-verified', title: 'Chain intact', detail: `${check.checkedCount} entries recomputed ${when}.` }
    : { icon: ShieldAlert, tone: 'text-destructive', title: 'Chain broken', detail: `${check.checkedCount} entries recomputed ${when}.` };
}

export function ChainIntegrityCard() {
  const stats = useAuditStats();
  const queryClient = useQueryClient();
  const verify = useMutation({
    mutationFn: runCheck,
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['audit-stats'] }),
  });

  const integrity = stats.data?.chainIntegrity;
  const check = verify.data ?? integrity?.lastCheck ?? null;
  const { icon: Icon, tone, title, detail } = describe(check, verify.isError);
  const failures = verify.data?.failures ?? [];

  return (
    <Card className="h-full flex flex-col justify-between">
      <div>
        <CardHeader className="pb-3 border-b">
          <CardTitle className="text-base font-semibold">Audit log integrity</CardTitle>
          <CardDescription className="text-xs">Each audit entry carries a SHA-256 hash of itself and of the one before it.</CardDescription>
        </CardHeader>
        <CardContent className="pt-4 space-y-4">
          <div role="status" className="flex items-start gap-3">
            <Icon className={`w-6 h-6 shrink-0 ${tone}`} />
            <div>
              <p className={`text-lg font-semibold ${tone}`}>{title}</p>
              <p className="text-xs text-muted-foreground">{detail}</p>
            </div>
          </div>
          {failures.length > 0 ? (
            <ul className="text-xs text-destructive font-mono space-y-0.5">
              {failures.slice(0, 5).map((f) => (
                <li key={`${f.seq}-${f.type}`}>
                  Entry #{f.seq}: {f.type === 'link' ? 'does not follow the entry before it' : 'content does not match its hash'}
                </li>
              ))}
            </ul>
          ) : null}
          <p className="text-xs text-muted-foreground border-t pt-3">
            {stats.isError ? 'The newest sequence number could not be read.' : `Newest entry: ${integrity ? `#${integrity.latestSeq}` : '—'}`}
          </p>
        </CardContent>
      </div>
      <CardFooter className="pt-3 border-t">
        <Button onClick={() => verify.mutate()} disabled={verify.isPending} className="w-full gap-2">
          <RefreshCw className={`w-4 h-4 ${verify.isPending ? 'animate-spin' : ''}`} />
          {verify.isPending ? 'Checking...' : 'Check the audit log now'}
        </Button>
      </CardFooter>
    </Card>
  );
}

export default ChainIntegrityCard;
