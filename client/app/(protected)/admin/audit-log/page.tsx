'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export default function AuditLogPage() {
  const [page, setPage] = useState(1);
  const [action, setAction] = useState<string>('all');
  const [userId, setUserId] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['audit-logs', page, action, userId],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page) });
      if (action !== 'all') params.set('action', action);
      if (userId) params.set('userId', userId);
      
      const res = await fetch(`/api/audit?${params.toString()}`);
      if (!res.ok) throw new Error('Failed to fetch audit logs');
      return res.json();
    }
  });

  const logs = data?.data?.data || [];
  const total = data?.data?.total || 0;

  return (
    <div className="flex flex-col gap-6 p-4 md:p-8 max-w-7xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Audit Logs</h1>
        <p className="text-muted-foreground">Immutable record of system actions and data access.</p>
      </div>

      <div className="flex flex-col md:flex-row gap-4 items-end">
        <div className="space-y-1 flex-1">
          <label className="text-xs font-medium text-muted-foreground">Action Type</label>
          <Select value={action} onValueChange={(val) => { if (val) setAction(val); }}>
            <SelectTrigger><SelectValue placeholder="All Actions" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Actions</SelectItem>
              <SelectItem value="READ">READ</SelectItem>
              <SelectItem value="CREATE">CREATE</SelectItem>
              <SelectItem value="UPDATE">UPDATE</SelectItem>
              <SelectItem value="DELETE">DELETE</SelectItem>
              <SelectItem value="NL_QUERY">NL_QUERY</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1 flex-1">
          <label className="text-xs font-medium text-muted-foreground">User ID</label>
          <Input 
            placeholder="Filter by user ID..." 
            value={userId} 
            onChange={(e) => setUserId(e.target.value)} 
          />
        </div>

        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>
            Previous
          </Button>
          <Button variant="outline" onClick={() => setPage(p => p + 1)} disabled={logs.length < 50}>
            Next
          </Button>
        </div>
      </div>

      <div className="border rounded-lg bg-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Timestamp</TableHead>
              <TableHead>User</TableHead>
              <TableHead>Action</TableHead>
              <TableHead>Resource</TableHead>
              <TableHead>Metadata</TableHead>
              <TableHead>IP Address</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">Loading logs...</TableCell>
              </TableRow>
            ) : logs.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">No audit logs found.</TableCell>
              </TableRow>
            ) : (
              logs.map((log: any) => (
                <TableRow key={log.id}>
                  <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                    {new Date(log.createdAt).toLocaleString()}
                  </TableCell>
                  <TableCell>
                    <div className="text-sm font-medium">{log.user?.name || log.userId}</div>
                    <div className="text-xs text-muted-foreground">{log.user?.email}</div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={log.action === 'DELETE' ? 'destructive' : 'outline'} className="text-[10px]">
                      {log.action}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="text-sm">{log.resourceType}</div>
                    {log.resourceId && <div className="text-xs font-mono text-muted-foreground">{log.resourceId}</div>}
                  </TableCell>
                  <TableCell>
                    <div className="max-w-[200px] max-h-20 overflow-auto text-[10px] font-mono bg-muted/50 p-1 rounded">
                      {JSON.stringify(log.metadata)}
                    </div>
                  </TableCell>
                  <TableCell className="text-xs font-mono text-muted-foreground">
                    {log.ipAddress || 'unknown'}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      
      <div className="text-sm text-muted-foreground">
        Showing page {page}. Total recorded events: {total}.
      </div>
    </div>
  );
}
