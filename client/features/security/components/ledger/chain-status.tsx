import React from 'react';
import { CircleDashed, GitCommit, Loader2, RefreshCw, ShieldAlert, ShieldCheck, WifiOff } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { formatIST } from './ledger-utils';
import type { ChainCheck } from './types';

interface ChainStatusProps {
  chain: ChainCheck | 'checking' | 'unavailable' | null;
  newestSeq: number | null;
  onVerify: () => void;
  onRefresh: () => void;
  refreshing: boolean;
}

function headline(chain: ChainStatusProps['chain']) {
  if (chain === null) return { icon: CircleDashed, tone: 'text-muted-foreground', text: 'Not checked yet' };
  if (chain === 'checking') return { icon: Loader2, tone: 'text-muted-foreground', text: 'Checking the chain...' };
  if (chain === 'unavailable') return { icon: WifiOff, tone: 'text-foreground', text: 'Could not check: the ledger did not answer' };
  return chain.intact
    ? { icon: ShieldCheck, tone: 'text-verified', text: `${chain.checkedCount} entries verified at ${formatIST(chain.checkedAt)}` }
    : { icon: ShieldAlert, tone: 'text-destructive', text: `Chain broken. ${chain.reason ?? ''}`.trim() };
}

export function ChainStatus({ chain, newestSeq, onVerify, onRefresh, refreshing }: ChainStatusProps) {
  const { icon: Icon, tone, text } = headline(chain);
  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <CardTitle className="text-xl font-bold tracking-tight">Ledger Chain Status</CardTitle>
            <CardDescription className="text-xs mt-0.5">
              Each entry is hashed, linked to the one before it and signed. Checking recomputes all three.
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={onRefresh} disabled={refreshing} className="gap-1.5 text-xs">
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} /> Refresh
            </Button>
            <Button size="sm" onClick={onVerify} disabled={chain === 'checking'} className="gap-1.5 text-xs">
              <GitCommit className="w-3.5 h-3.5" /> Verify Full Chain
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center justify-between gap-3 border-t pt-3 text-sm">
        <p role="status" className={`flex items-center gap-2 font-medium ${tone}`}>
          <Icon className={`w-4 h-4 ${chain === 'checking' ? 'animate-spin' : ''}`} /> {text}
        </p>
        <p className="font-mono text-xs text-muted-foreground">{newestSeq === null ? 'No entries' : `Newest entry #${newestSeq}`}</p>
      </CardContent>
    </Card>
  );
}
