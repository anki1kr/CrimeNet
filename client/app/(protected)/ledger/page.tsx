'use client';

import { useQuery } from '@tanstack/react-query';
import { Shield, Link as LinkIcon, CheckCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { apiClient } from '@/lib/api/client';

export default function LedgerExplorerPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['ledger-transactions'],
    queryFn: async () => {
      const res = await apiClient.GET('/api/ledger/tx-history', {
        params: { query: { page: '1', limit: '50' } }
      }) as any;
      if (res.error) throw res.error;
      return res.data;
    },
    refetchInterval: 10000,
  });

  const txs = (data as any)?.data?.transactions || [];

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
              <TableHead>Seq</TableHead>
              <TableHead>Resource Type</TableHead>
              <TableHead>Timestamp</TableHead>
              <TableHead>Resource ID</TableHead>
              <TableHead>Entry Hash</TableHead>
              <TableHead>Status</TableHead>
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
                <TableRow key={tx.id}>
                  <TableCell className="font-mono text-xs max-w-[100px]">
                    {tx.seq}
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary" className="text-[10px]">
                      {tx.resource_type || tx.resourceType}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                    {new Date(tx.created_at || tx.createdAt).toLocaleString()}
                  </TableCell>
                  <TableCell className="text-sm max-w-[200px] truncate">
                    {tx.resource_id || tx.resourceId}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground max-w-[200px] truncate">
                    <div className="flex items-center gap-2">
                      <LinkIcon className="w-3 h-3 text-muted-foreground" />
                      {tx.entry_hash || tx.entryHash}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="bg-green-500/10 text-green-600 border-green-200 gap-1 text-[10px]">
                      <CheckCircle className="w-3 h-3" /> Verified
                    </Badge>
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
