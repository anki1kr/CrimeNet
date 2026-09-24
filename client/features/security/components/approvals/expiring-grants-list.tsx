"use client";

import React, { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Clock,
  Eye,
  Download,
  ShieldBan,
  Search,
  AlertTriangle,
  FileText,
  UserCheck,
} from 'lucide-react';
import type { ExpiringGrantData } from './types';

interface ExpiringGrantsListProps {
  grants: ExpiringGrantData[];
  onRevokeGrant: (grantId: string, reason: string) => Promise<void> | void;
  className?: string;
}

export function ExpiringGrantsList({
  grants,
  onRevokeGrant,
  className = '',
}: ExpiringGrantsListProps) {
  const [search, setSearch] = useState('');
  const [selectedGrant, setSelectedGrant] = useState<ExpiringGrantData | null>(null);
  const [revokeReason, setRevokeReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const filteredGrants = grants.filter((g) => {
    const term = search.toLowerCase();
    return (
      g.userName.toLowerCase().includes(term) ||
      g.userBadge.toLowerCase().includes(term) ||
      g.fileName.toLowerCase().includes(term) ||
      g.originatingCaseNumber.toLowerCase().includes(term)
    );
  });

  const handleOpenRevoke = (grant: ExpiringGrantData) => {
    setSelectedGrant(grant);
    setRevokeReason('');
  };

  const handleConfirmRevoke = async () => {
    if (!selectedGrant) return;
    setIsSubmitting(true);
    try {
      await onRevokeGrant(selectedGrant.id, revokeReason || 'Administrative revocation by supervisor');
      setSelectedGrant(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  // eslint-disable-next-line react-hooks/purity
  const now = useMemo(() => Date.now(), []);
  const formatExpiryTime = (expiresAt: string) => {
    const diff = new Date(expiresAt).getTime() - now;
    if (diff <= 0) return 'Expired';
    const totalMinutes = Math.floor(diff / (60 * 1000));
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    if (hours > 24) {
      const days = Math.floor(hours / 24);
      return `${days}d ${hours % 24}h remaining`;
    }
    if (hours > 0) return `${hours}h ${mins}m remaining`;
    return `${mins}m remaining`;
  };

  return (
    <Card className={`border-border ${className}`}>
      <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4">
        <div>
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <Clock className="w-4 h-4 text-primary" />
            Active &amp; Expiring Grants
          </CardTitle>
          <CardDescription className="text-xs">
            Originator-controlled time-boxed grants. Enforce zero-trust revocation at any time.
          </CardDescription>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Filter grants by officer, case, or file..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-8 pl-8 text-xs"
            />
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        <div className="border-t overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/40 text-xs">
              <TableRow>
                <TableHead>Grantee Officer</TableHead>
                <TableHead>Target Evidence &amp; Case</TableHead>
                <TableHead>Scope</TableHead>
                <TableHead>Quota Consumption</TableHead>
                <TableHead>Time to Expiry</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="text-xs">
              {filteredGrants.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                    No active access grants found matching criteria.
                  </TableCell>
                </TableRow>
              ) : (
                filteredGrants.map((grant) => {
                  const isRevoked = Boolean(grant.revokedAt);
                  const isExpiringSoon =
                    !isRevoked &&
                    new Date(grant.expiresAt).getTime() - now < 60 * 60 * 1000;

                  return (
                    <TableRow key={grant.id} className={isRevoked ? 'opacity-60 bg-muted/20' : ''}>
                      <TableCell>
                        <div className="font-medium text-foreground flex items-center gap-1.5">
                          <UserCheck className="w-3.5 h-3.5 text-muted-foreground" />
                          {grant.userName}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          <span className="font-mono">{grant.userBadge}</span> • {grant.userStation}
                        </div>
                      </TableCell>

                      <TableCell className="max-w-[220px]">
                        <div className="font-medium truncate flex items-center gap-1.5" title={grant.fileName}>
                          <FileText className="w-3.5 h-3.5 text-primary shrink-0" />
                          <span className="truncate">{grant.fileName}</span>
                        </div>
                        <div className="text-[11px] font-mono text-muted-foreground">
                          Case: {grant.originatingCaseNumber}
                        </div>
                      </TableCell>

                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          {grant.level === 'DOWNLOAD' ? (
                            <Badge variant="outline" className="text-[10px] bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/30 gap-1">
                              <Download className="w-3 h-3" /> DOWNLOAD
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-[10px] bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/30 gap-1">
                              <Eye className="w-3 h-3" /> VIEW
                            </Badge>
                          )}
                          <span className="text-[10px] text-muted-foreground font-mono" title={grant.watermarkProfile}>
                            WM Active
                          </span>
                        </div>
                      </TableCell>

                      <TableCell>
                        <div className="space-y-1 w-36">
                          <div className="flex justify-between text-[11px]">
                            <span className="text-muted-foreground">Views:</span>
                            <span className="font-mono font-medium">
                              {grant.viewCount} / {grant.maxViews}
                            </span>
                          </div>
                          <div className="h-1.5 w-full bg-secondary rounded-full overflow-hidden">
                            <div
                              className="h-full bg-primary"
                              style={{ width: `${Math.min(100, (grant.viewCount / grant.maxViews) * 100)}%` }}
                            />
                          </div>
                          {grant.level === 'DOWNLOAD' && (
                            <div className="flex justify-between text-[10px] text-muted-foreground pt-0.5">
                              <span>Downloads:</span>
                              <span className="font-mono">
                                {grant.downloadCount} / {grant.maxDownloads}
                              </span>
                            </div>
                          )}
                        </div>
                      </TableCell>

                      <TableCell>
                        {isRevoked ? (
                          <Badge variant="destructive" className="text-[10px]">
                            REVOKED
                          </Badge>
                        ) : (
                          <div className="space-y-0.5">
                            <span
                              className={`font-mono font-medium flex items-center gap-1 ${
                                isExpiringSoon
                                  ? 'text-red-600 dark:text-red-400'
                                  : 'text-foreground'
                              }`}
                            >
                              {isExpiringSoon && <AlertTriangle className="w-3 h-3" />}
                              {formatExpiryTime(grant.expiresAt)}
                            </span>
                            <span className="text-[10px] text-muted-foreground block">
                              Until {new Date(grant.expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                        )}
                      </TableCell>

                      <TableCell className="text-right">
                        {isRevoked ? (
                          <span className="text-[11px] text-muted-foreground italic">Revoked</span>
                        ) : (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleOpenRevoke(grant)}
                            className="h-7 px-2.5 text-xs text-red-600 hover:text-red-700 hover:bg-red-500/10 border-red-200 dark:border-red-900"
                          >
                            <ShieldBan className="w-3.5 h-3.5 mr-1" />
                            Revoke
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>

      {/* Revocation Dialog */}
      <Dialog open={Boolean(selectedGrant)} onOpenChange={(open) => !open && setSelectedGrant(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <ShieldBan className="w-5 h-5" />
              Revoke Access Grant
            </DialogTitle>
            <DialogDescription className="text-xs">
              Immediate cryptographic invalidation. The officer will lose access instantaneously and any active session will terminate.
            </DialogDescription>
          </DialogHeader>

          {selectedGrant && (
            <div className="space-y-3 text-xs py-2">
              <div className="p-3 bg-muted/40 rounded-lg space-y-1">
                <div>
                  <span className="text-muted-foreground">Officer: </span>
                  <span className="font-semibold text-foreground">{selectedGrant.userName}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Evidence File: </span>
                  <span className="font-mono text-foreground">{selectedGrant.fileName}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Case: </span>
                  <span className="font-mono text-foreground">{selectedGrant.originatingCaseNumber}</span>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-muted-foreground">
                  Reason for Revocation (Audited in Ledger)
                </label>
                <Input
                  placeholder="e.g. Investigation completed, operational sensitivity, role change..."
                  value={revokeReason}
                  onChange={(e) => setRevokeReason(e.target.value)}
                  className="text-xs"
                />
              </div>
            </div>
          )}

          <DialogFooter className="flex items-center justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setSelectedGrant(null)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleConfirmRevoke}
              disabled={isSubmitting}
              className="bg-red-600 hover:bg-red-700"
            >
              {isSubmitting ? 'Revoking...' : 'Confirm Immediate Revoke'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
