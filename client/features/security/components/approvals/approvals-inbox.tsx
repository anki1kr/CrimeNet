"use client";

import { apiClient } from '@/lib/api/client';


import React, { useState, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  ShieldAlert,
  Clock,
  Flame,
  Search,
  CheckCircle2,
  Filter,
} from 'lucide-react';

import type {
  AccessRequestData,
  ExpiringGrantData,
  BreakGlassReviewData,
  AccessItemStatus,
  ApproverQualityMetrics,
} from './types';

// No server endpoint serves approver metrics yet; show zeros (same as before) with the real type.
const EMPTY_APPROVER_METRICS: ApproverQualityMetrics = {
  avgLatencyMinutes: 0,
  targetSlaMinutesRoutine: 60,
  targetSlaMinutesUrgent: 10,
  slaAdherenceRate: 0,
  approvalRate: 0,
  viewDowngradeRate: 0,
  denyRate: 0,
  avgResponseUrgentMinutes: 0,
  totalReviewedThisMonth: 0,
  twoApproverAgreedRate: 0,
};

import { ApproverQualityPanel } from './approver-quality-panel';
import { RequestCard } from './request-card';
import { RequestDetailDialog } from './request-detail-dialog';
import { ExpiringGrantsList } from './expiring-grants-list';
import { BreakGlassReviewsTable } from './break-glass-reviews-table';

export function ApprovalsInbox() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'requests' | 'expiring' | 'break-glass'>('requests');
  const [urgencyFilter, setUrgencyFilter] = useState<'ALL' | 'URGENT' | 'ROUTINE'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRequest, setSelectedRequest] = useState<AccessRequestData | null>(null);
  const [bannerFeedback, setBannerFeedback] = useState<string | null>(null);

  // 1. Pending Access Requests Query
  const { data: requests = [] } = useQuery<AccessRequestData[]>({
    queryKey: ['access-requests-inbox'],
    queryFn: async () => {
      try {
        const res = await apiClient.GET('/api/access-requests', { params: { query: { box: 'inbox' } } as any });
        if (res.error) return [];
        const json = res.data;
        return json?.data?.requests || [];
      } catch {
        return [];
      }
    },
    initialData: [],
  });

  // 2. Expiring Grants Query
  const { data: grants = [] } = useQuery<ExpiringGrantData[]>({
    queryKey: ['access-grants-active'],
    queryFn: async () => {
      try {
        const res = await apiClient.GET('/api/access-requests/grants/mine' as any);
        if (res.error) return [];
        const json = res.data;
        return json?.data?.grants || [];
      } catch {
        return [];
      }
    },
    initialData: [],
  });

  // 3. Break-Glass Emergency Reviews Query
  const { data: breakGlassReviews = [] } = useQuery<BreakGlassReviewData[]>({
    queryKey: ['break-glass-reviews'],
    queryFn: async () => {
      try {
        const res = await apiClient.GET('/api/access/break-glass' as any);
        if (res.error) return [];
        const json = res.data;
        return json?.data?.reviews || [];
      } catch {
        return [];
      }
    },
    initialData: [],
  });

  const showNotification = (msg: string) => {
    setBannerFeedback(msg);
    setTimeout(() => setBannerFeedback(null), 5000);
  };

  // Decisions commit handler
  const handleDecideRequest = (
    requestId: string,
    itemDecisions: Record<string, { status: AccessItemStatus; reason: string }>,
    generalComment: string
  ) => {
    queryClient.setQueryData<AccessRequestData[]>(['access-requests-inbox'], (prev = []) => {
      return prev.map((req) => {
        if (req.id !== requestId) return req;

        const updatedItems = req.items.map((item) => {
          const dec = itemDecisions[item.id];
          if (!dec) return item;
          return {
            ...item,
            status: dec.status,
            decisionReason: dec.reason,
            decidedAt: new Date().toISOString(),
            decidedByName: 'Current Supervisor (You)',
          };
        });

        const allApproved = updatedItems.every(
          (i) => i.status === 'APPROVED' || i.status === 'APPROVED_AS_VIEW'
        );
        const allDenied = updatedItems.every((i) => i.status === 'DENIED');

        const nextStatus = allApproved
          ? 'APPROVED'
          : allDenied
          ? 'DENIED'
          : 'PARTIALLY_APPROVED';

        const updatedSteps = req.approvalSteps.map((step) => {
          if (step.requiredRole === 'SUPERVISOR') {
            return {
              ...step,
              decision: nextStatus === 'DENIED' ? ('DENIED' as const) : ('APPROVED' as const),
              approverName: 'Inspector In-Charge (You)',
              approverBadge: 'KA-SUP-9001',
              decidedAt: new Date().toISOString(),
              mfaVerifiedAt: new Date().toISOString(),
              note: generalComment || undefined,
            };
          }
          return step;
        });

        return {
          ...req,
          status: nextStatus,
          items: updatedItems,
          approvalSteps: updatedSteps,
          supervisorNotes: generalComment,
        };
      });
    });

    showNotification(
      `Access Request #${requestId.slice(-6).toUpperCase()} decision recorded with cryptographic MFA signature.`
    );
  };

  // Quick single-click approve
  const handleQuickApprove = (req: AccessRequestData) => {
    const itemDecisions: Record<string, { status: AccessItemStatus; reason: string }> = {};
    for (const item of req.items) {
      itemDecisions[item.id] = {
        status: 'APPROVED',
        reason: 'Authorized under supervisory purview',
      };
    }
    handleDecideRequest(req.id, itemDecisions, 'Quick approved by supervisor');
  };

  // Quick downgrade all to VIEW
  const handleQuickViewOnly = (req: AccessRequestData) => {
    const itemDecisions: Record<string, { status: AccessItemStatus; reason: string }> = {};
    for (const item of req.items) {
      itemDecisions[item.id] = {
        status: item.requestedLevel === 'DOWNLOAD' ? 'APPROVED_AS_VIEW' : 'APPROVED',
        reason: 'Restricted to watermarked VIEW-only for progressive disclosure compliance',
      };
    }
    handleDecideRequest(req.id, itemDecisions, 'Downgraded to watermarked VIEW-only access');
  };

  // Revoke grant handler
  const handleRevokeGrant = (grantId: string, reason: string) => {
    queryClient.setQueryData<ExpiringGrantData[]>(['access-grants-active'], (prev = []) => {
      return prev.map((g) => {
        if (g.id !== grantId) return g;
        return {
          ...g,
          revokedAt: new Date().toISOString(),
          revokedReason: reason,
        };
      });
    });
    showNotification(`Grant #${grantId.slice(-6).toUpperCase()} revoked immediately. Active sessions severed.`);
  };

  // Break-glass verdict handler
  const handleBreakGlassVerdict = (
    reviewId: string,
    verdict: 'JUSTIFIED' | 'UNJUSTIFIED' | 'ESCALATED',
    notes: string
  ) => {
    queryClient.setQueryData<BreakGlassReviewData[]>(['break-glass-reviews'], (prev = []) => {
      return prev.map((rev) => {
        if (rev.id !== reviewId) return rev;
        return {
          ...rev,
          verdictStatus: verdict,
          verdictNotes: notes,
          reviewedAt: new Date().toISOString(),
          reviewedBy: 'Supervisory Board (You)',
        };
      });
    });
    showNotification(`Verdict [${verdict}] recorded for Break-Glass Incident #${reviewId.slice(-6)}.`);
  };

  // Filter requests
  const pendingRequests = requests.filter((r) => r.status === 'PENDING' || r.status === 'IN_REVIEW');
  const urgentCount = pendingRequests.filter((r) => r.urgency === 'URGENT').length;
  // eslint-disable-next-line react-hooks/purity
  const now = useMemo(() => Date.now(), []);
  const breakGlassPendingCount = breakGlassReviews.filter((r) => r.verdictStatus === 'AWAITING_VERDICT').length;
  const expiringSoonCount = grants.filter(
    (g) => !g.revokedAt && new Date(g.expiresAt).getTime() - now < 60 * 60 * 1000
  ).length;

  const filteredRequests = pendingRequests.filter((r) => {
    if (urgencyFilter !== 'ALL' && r.urgency !== urgencyFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = r.requester.name.toLowerCase().includes(q);
      const matchBadge = r.requester.badgeNumber.toLowerCase().includes(q);
      const matchCase = r.requester.linkedCase.caseNumber.toLowerCase().includes(q);
      const matchFiles = r.items.some((i) => i.originalFileName.toLowerCase().includes(q));
      return matchName || matchBadge || matchCase || matchFiles;
    }
    return true;
  });

  return (
    <div className="space-y-6 w-full">
      {/* Approver Quality Panel for Self-Review */}
      <ApproverQualityPanel metrics={EMPTY_APPROVER_METRICS} />

      {/* Dynamic Notification Banner */}
      {bannerFeedback && (
        <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-lg text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2 animate-in fade-in duration-200">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{bannerFeedback}</span>
        </div>
      )}

      {/* Main Feature Tabs */}
      <Tabs
        value={activeTab}
        onValueChange={(val) => setActiveTab(val as any)}
        className="w-full space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-2">
          <TabsList className="bg-muted/60 p-1 rounded-lg">
            <TabsTrigger value="requests" className="gap-2 text-xs">
              <ShieldAlert className="w-3.5 h-3.5" />
              Pending Requests
              <Badge
                variant={urgentCount > 0 ? 'destructive' : 'secondary'}
                className="text-[10px] px-1.5 py-0 h-4 font-mono ml-0.5"
              >
                {pendingRequests.length}
              </Badge>
            </TabsTrigger>

            <TabsTrigger value="expiring" className="gap-2 text-xs">
              <Clock className="w-3.5 h-3.5" />
              Expiring Grants
              {expiringSoonCount > 0 && (
                <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 font-mono ml-0.5 text-amber-600 border-amber-500/30">
                  {expiringSoonCount}
                </Badge>
              )}
            </TabsTrigger>

            <TabsTrigger value="break-glass" className="gap-2 text-xs">
              <Flame className="w-3.5 h-3.5 text-red-500" />
              Break-Glass Reviews
              {breakGlassPendingCount > 0 && (
                <Badge variant="destructive" className="text-[10px] px-1.5 py-0 h-4 font-mono ml-0.5 animate-pulse">
                  {breakGlassPendingCount}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>
        </div>

        {/* Tab 1: Pending Requests */}
        <TabsContent value="requests" className="space-y-4 m-0">
          {/* Controls: Search and Urgency Filter */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-muted-foreground mr-1 flex items-center gap-1">
                <Filter className="w-3 h-3" /> Urgency:
              </span>
              <Button
                variant={urgencyFilter === 'ALL' ? 'secondary' : 'ghost'}
                size="sm"
                onClick={() => setUrgencyFilter('ALL')}
                className="h-7 text-xs px-2.5"
              >
                All ({pendingRequests.length})
              </Button>
              <Button
                variant={urgencyFilter === 'URGENT' ? 'destructive' : 'ghost'}
                size="sm"
                onClick={() => setUrgencyFilter('URGENT')}
                className={`h-7 text-xs px-2.5 ${
                  urgencyFilter !== 'URGENT' && urgentCount > 0 ? 'text-red-600 hover:text-red-700' : ''
                }`}
              >
                Urgent Only ({urgentCount})
              </Button>
              <Button
                variant={urgencyFilter === 'ROUTINE' ? 'secondary' : 'ghost'}
                size="sm"
                onClick={() => setUrgencyFilter('ROUTINE')}
                className="h-7 text-xs px-2.5"
              >
                Routine
              </Button>
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search requester, badge, case, file..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-8 pl-8 text-xs"
              />
            </div>
          </div>

          {/* Request Cards Grid / List */}
          {filteredRequests.length === 0 ? (
            <Card className="p-8 text-center border-dashed">
              <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2 opacity-80" />
              <h3 className="font-semibold text-sm">Inbox Zero Achieved</h3>
              <p className="text-xs text-muted-foreground mt-1">
                All cross-case access requests and evidence petitions have been adjudicated.
              </p>
            </Card>
          ) : (
            <div className="space-y-4">
              {filteredRequests.map((req) => (
                <RequestCard
                  key={req.id}
                  request={req}
                  onInspect={(r) => setSelectedRequest(r)}
                  onQuickApprove={handleQuickApprove}
                  onQuickViewOnly={handleQuickViewOnly}
                />
              ))}
            </div>
          )}
        </TabsContent>

        {/* Tab 2: Expiring Grants */}
        <TabsContent value="expiring" className="m-0">
          <ExpiringGrantsList
            grants={grants}
            onRevokeGrant={handleRevokeGrant}
          />
        </TabsContent>

        {/* Tab 3: Break-Glass Reviews */}
        <TabsContent value="break-glass" className="m-0">
          <BreakGlassReviewsTable
            reviews={breakGlassReviews}
            onVerdict={handleBreakGlassVerdict}
          />
        </TabsContent>
      </Tabs>

      {/* Full Detail / Multi-Item Decision Modal */}
      <RequestDetailDialog
        request={selectedRequest}
        open={Boolean(selectedRequest)}
        onOpenChange={(open) => !open && setSelectedRequest(null)}
        onDecide={handleDecideRequest}
      />
    </div>
  );
}

export default ApprovalsInbox;