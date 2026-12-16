"use client";

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ShieldAlert, Clock, Flame, Search, CheckCircle2, Filter } from 'lucide-react';

import type { AccessRequestData, ApproverQualityMetrics, ItemDecisionInput } from './types';
import { isOpen } from './format';
import { useApprovals } from './use-approvals';
import { ErrorNotice, PlainNotice } from './query-state';
import { ApproverQualityPanel } from './approver-quality-panel';
import { RequestCard } from './request-card';
import { RequestDetailDialog } from './request-detail-dialog';
import { ExpiringGrantsList } from './expiring-grants-list';
import { BreakGlassReviewsTable } from './break-glass-reviews-table';

// No server endpoint serves approver metrics yet.
const NO_METRICS: ApproverQualityMetrics = {
  avgLatencyMinutes: null,
  targetSlaMinutesRoutine: null,
  targetSlaMinutesUrgent: null,
  slaAdherenceRate: null,
  approvalRate: null,
  viewDowngradeRate: null,
  denyRate: null,
  avgResponseUrgentMinutes: null,
  totalReviewedThisMonth: null,
  twoApproverAgreedRate: null,
};

type TabName = 'requests' | 'expiring' | 'break-glass';
type UrgencyFilter = 'ALL' | 'URGENT' | 'ROUTINE';

function matches(request: AccessRequestData, query: string): boolean {
  const haystack = [
    request.requester.name,
    request.requester.stationName ?? '',
    request.linkedCase.firNumber,
    ...request.items.map((item) => item.originalFileName),
  ];
  return haystack.some((value) => value.toLowerCase().includes(query));
}

export function ApprovalsInbox() {
  const { inbox, grants, breakGlass, feedback, dismissError, isDeciding, decide, revoke } = useApprovals();
  const [activeTab, setActiveTab] = useState<TabName>('requests');
  const [urgencyFilter, setUrgencyFilter] = useState<UrgencyFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [now] = useState(() => Date.now());

  const pendingRequests = (inbox.data ?? []).filter(
    (r) => r.status === 'PENDING' || r.status === 'IN_REVIEW'
  );
  const urgentCount = pendingRequests.filter((r) => r.urgency === 'URGENT').length;
  const expiringSoonCount = (grants.data ?? []).filter(
    (g) => new Date(g.expiresAt).getTime() - now < 60 * 60 * 1000
  ).length;
  const breakGlassCount = breakGlass.data?.available ? breakGlass.data.reviews.length : 0;
  // Looked up by id so the dialog follows refetched data.
  const selectedRequest = pendingRequests.find((r) => r.id === selectedId) ?? null;

  const query = searchQuery.trim().toLowerCase();
  const filteredRequests = pendingRequests.filter(
    (r) => (urgencyFilter === 'ALL' || r.urgency === urgencyFilter) && (!query || matches(r, query))
  );

  const decideOpenItems = (request: AccessRequestData, viewOnly: boolean) => {
    const decisions: Record<string, ItemDecisionInput> = {};
    for (const item of request.items.filter(isOpen)) {
      decisions[item.id] = {
        decision: viewOnly && item.requestedLevel === 'DOWNLOAD' ? 'APPROVED_AS_VIEW' : 'APPROVED',
      };
    }
    void decide(request, decisions);
  };

  const closeDialog = () => {
    setSelectedId(null);
    dismissError();
  };

  const renderRequests = () => {
    if (inbox.isPending) return <PlainNotice title="Loading requests..." />;
    if (inbox.isError) {
      return (
        <ErrorNotice
          message={`Could not load access requests: ${inbox.error.message}`}
          onRetry={() => void inbox.refetch()}
        />
      );
    }
    if (pendingRequests.length === 0) return <PlainNotice title="No requests are waiting for your decision." />;
    if (filteredRequests.length === 0) return <PlainNotice title="No requests match this filter." />;
    return (
      <div className="space-y-4">
        {filteredRequests.map((req) => (
          <RequestCard
            key={req.id}
            request={req}
            busy={isDeciding}
            onInspect={(r) => {
              dismissError();
              setSelectedId(r.id);
            }}
            onQuickApprove={(r) => decideOpenItems(r, false)}
            onQuickViewOnly={(r) => decideOpenItems(r, true)}
          />
        ))}
      </div>
    );
  };

  const renderGrants = () => {
    if (grants.isPending) return <PlainNotice title="Loading grants..." />;
    if (grants.isError) {
      return (
        <ErrorNotice
          message={`Could not load grants: ${grants.error.message}`}
          onRetry={() => void grants.refetch()}
        />
      );
    }
    return <ExpiringGrantsList grants={grants.data} onRevokeGrant={revoke} />;
  };

  const renderBreakGlass = () => {
    if (breakGlass.isPending) return <PlainNotice title="Loading reviews..." />;
    if (breakGlass.isError) {
      return (
        <ErrorNotice
          message={`Could not load break-glass reviews: ${breakGlass.error.message}`}
          onRetry={() => void breakGlass.refetch()}
        />
      );
    }
    if (!breakGlass.data.available) {
      return <PlainNotice title="Not available yet" detail="The server does not provide break-glass reviews." />;
    }
    return <BreakGlassReviewsTable reviews={breakGlass.data.reviews} />;
  };

  const filterButton = (value: UrgencyFilter, label: string, className = '') => (
    <Button
      variant={urgencyFilter !== value ? 'ghost' : value === 'URGENT' ? 'destructive' : 'secondary'}
      size="sm"
      onClick={() => setUrgencyFilter(value)}
      className={`h-7 text-xs px-2.5 ${className}`}
    >
      {label}
    </Button>
  );

  return (
    <div className="space-y-6 w-full">
      <ApproverQualityPanel metrics={NO_METRICS} />

      {feedback?.kind === 'success' && (
        <div
          role="status"
          className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-lg text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2 animate-in fade-in duration-200"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{feedback.text}</span>
        </div>
      )}
      {/* While the dialog is open it shows the error itself. */}
      {feedback?.kind === 'error' && !selectedRequest && <ErrorNotice message={feedback.text} />}

      <Tabs value={activeTab} onValueChange={(val) => setActiveTab(val as TabName)} className="w-full space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-2">
          <TabsList className="bg-muted/60 p-1 rounded-lg">
            <TabsTrigger value="requests" className="gap-2 text-xs">
              <ShieldAlert className="w-3.5 h-3.5" />
              Pending Requests
              {inbox.isSuccess && (
                <Badge
                  variant={urgentCount > 0 ? 'destructive' : 'secondary'}
                  className="text-[10px] px-1.5 py-0 h-4 font-mono ml-0.5"
                >
                  {pendingRequests.length}
                </Badge>
              )}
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
              {breakGlassCount > 0 && (
                <Badge variant="destructive" className="text-[10px] px-1.5 py-0 h-4 font-mono ml-0.5">
                  {breakGlassCount}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="requests" className="space-y-4 m-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-muted-foreground mr-1 flex items-center gap-1">
                <Filter className="w-3 h-3" /> Urgency:
              </span>
              {filterButton('ALL', `All (${pendingRequests.length})`)}
              {filterButton(
                'URGENT',
                `Urgent Only (${urgentCount})`,
                urgencyFilter !== 'URGENT' && urgentCount > 0 ? 'text-red-600 hover:text-red-700' : ''
              )}
              {filterButton('ROUTINE', 'Routine')}
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search requester, station, case, file..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-8 pl-8 text-xs"
              />
            </div>
          </div>

          {renderRequests()}
        </TabsContent>

        <TabsContent value="expiring" className="m-0">
          {renderGrants()}
        </TabsContent>

        <TabsContent value="break-glass" className="m-0">
          {renderBreakGlass()}
        </TabsContent>
      </Tabs>

      {selectedRequest && (
        <RequestDetailDialog
          key={selectedRequest.id}
          request={selectedRequest}
          busy={isDeciding}
          error={feedback?.kind === 'error' ? feedback.text : null}
          onClose={closeDialog}
          onDecide={decide}
        />
      )}
    </div>
  );
}

export default ApprovalsInbox;
