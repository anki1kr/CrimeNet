'use client';

import { useQuery } from '@tanstack/react-query';
import { Shield, Link as LinkIcon, CheckCircle, AlertOctagon } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export default function LedgerExplorerPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['ledger-transactions'],
    queryFn: async () => {
      const res = await fetch('/api/ledger/tx-history');
      if (!res.ok) throw new Error('Failed to fetch ledger tx history');
      return res.json();
    },
    // Poll every 10s to simulate live block explorer
    refetchInterval: 10000,
  });

  const txs = data?.data || [];

  return (
    <div className="flex flex-col gap-6 p-4 md:p-8 max-w-7xl mx-auto">
      <div className="flex items-center gap-3">
        <div className="p-3 bg-blue-100 text-blue-600 rounded-full dark:bg-blue-900/30 dark:text-blue-400">
          <Shield className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Ledger Explorer</h1>
          <p className="text-muted-foreground">Immutable blockchain transaction history across consortium organizations.</p>
        </div>
      </div>

      <div className="border rounded-lg bg-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Tx ID</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Timestamp</TableHead>
              <TableHead>Resource</TableHead>
              <TableHead>Reference</TableHead>
              <TableHead>Verification</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">Syncing with blockchain...</TableCell>
              </TableRow>
            ) : txs.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">No transactions found on ledger.</TableCell>
              </TableRow>
            ) : (
              txs.map((tx: any) => (
                <TableRow key={tx.txId}>
                  <TableCell className="font-mono text-xs max-w-[200px] truncate">
                    <div className="flex items-center gap-2">
                      <LinkIcon className="w-3 h-3 text-muted-foreground" />
                      {tx.txId}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={tx.type === 'WARRANT' ? 'secondary' : 'default'} className="text-[10px]">
                      {tx.type}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                    {new Date(tx.timestamp).toLocaleString()}
                  </TableCell>
                  <TableCell className="text-sm">
                    {tx.resource}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {tx.ref}
                  </TableCell>
                  <TableCell>
                    {tx.type === 'ANCHOR' ? (
                      <Badge variant="outline" className="bg-green-500/10 text-green-600 border-green-200 gap-1 text-[10px]">
                        <CheckCircle className="w-3 h-3" /> Anchored
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="bg-blue-500/10 text-blue-600 border-blue-200 gap-1 text-[10px]">
                        <Shield className="w-3 h-3" /> Enforced
                      </Badge>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
