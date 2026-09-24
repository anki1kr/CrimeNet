"use client";

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { StatusPill } from '@/components/sentinel/core/status-pill';
import { Button } from '@/components/ui/button';
import { Search, ShieldAlert, UserX } from 'lucide-react';

export function InsiderInbox() {
  const { data: alerts, isLoading } = useQuery({
    queryKey: ['insider-alerts'],
    queryFn: async () => {
      // Stubbing the query to /api/insider/alerts
      return [
        { id: '1', severity: 'CRITICAL', status: 'OPEN', user: 'INS-001', reason: 'High velocity cross-scope access', score: 95, date: new Date().toISOString() },
        { id: '2', severity: 'HIGH', status: 'IN_REVIEW', user: 'INS-042', reason: 'Abnormal login times + export', score: 82, date: new Date(Date.now() - 86400000).toISOString() },
      ];
    }
  });

  return (
    <Card className="col-span-full mt-6">
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-threat" />
            Insider Threat Alerts (X3)
          </CardTitle>
          <CardDescription>Inbox for severity-ranked anomalies and user risk profiles.</CardDescription>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm">
            <UserX className="w-4 h-4 mr-2" />
            Watchlist
          </Button>
          <Button variant="outline" size="sm">
            <Search className="w-4 h-4 mr-2" />
            Risk Profiles
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="border rounded-md overflow-hidden bg-background">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Severity</TableHead>
                <TableHead>User</TableHead>
                <TableHead>Risk Score</TableHead>
                <TableHead>Factor Breakdown</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Detected</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">Loading alerts...</TableCell>
                </TableRow>
              ) : (
                alerts?.map((alert) => (
                  <TableRow key={alert.id}>
                    <TableCell>
                      <Badge variant={alert.severity === 'CRITICAL' ? 'destructive' : 'default'} className="text-[10px]">
                        {alert.severity}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-xs">{alert.user}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div className="w-full bg-secondary h-2 rounded-full overflow-hidden w-16">
                          <div className={`h-full ${alert.score > 90 ? 'bg-threat' : 'bg-attention'}`} style={{ width: `${alert.score}%` }} />
                        </div>
                        <span className="text-xs font-bold">{alert.score}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{alert.reason}</TableCell>
                    <TableCell>
                      <StatusPill status={alert.status === 'OPEN' ? 'error' : 'warning'} label={alert.status} />
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{new Date(alert.date).toLocaleString()}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm">Investigate</Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
