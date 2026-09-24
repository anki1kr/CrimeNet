"use client";

import React, { useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ChainIntegrityCard } from '@/features/security/components/overview/chain-integrity-card';
import { SecurityStats } from '@/features/security/components/overview/security-stats';
import { AuditExplorer } from '@/features/security/components/explorer/audit-explorer';
import { ActivityViews } from '@/features/security/components/activities/activity-views';
import { InsiderInbox } from '@/features/security/components/alerts/insider-inbox';
import { ApprovalsInbox } from '@/features/security/components/approvals/approvals-inbox';
import { RandomReviewQueue } from '@/features/security/components/review/random-review-queue';
import { LedgerExplorer } from '@/features/security/components/ledger/ledger-explorer';
import { Shield } from 'lucide-react';

export default function SecurityAndAuditCenter() {
  const [activeTab, setActiveTab] = useState('overview');

  return (
    <div className="flex flex-col gap-6 p-4 md:p-8 max-w-[1600px] mx-auto w-full">
      <div className="flex items-center gap-3">
        <div className="p-2 bg-primary/10 rounded-lg">
          <Shield className="w-6 h-6 text-primary" />
        </div>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Security & Audit Center</h1>
          <p className="text-muted-foreground">Immutable operations console and integrity verification.</p>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="w-full justify-start overflow-x-auto border-b rounded-none bg-transparent p-0 pb-px">
          <TabsTrigger value="overview" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent">Overview</TabsTrigger>
          <TabsTrigger value="explorer" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent">Audit Explorer</TabsTrigger>
          <TabsTrigger value="activity" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent">Activity Views</TabsTrigger>
          <TabsTrigger value="alerts" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent">Insider Alerts (X3)</TabsTrigger>
          <TabsTrigger value="approvals" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent">Approvals Inbox</TabsTrigger>
          <TabsTrigger value="reviews" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent">Review Queue</TabsTrigger>
          <TabsTrigger value="ledger" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent">Ledger Verification</TabsTrigger>
        </TabsList>
        
        <TabsContent value="overview" className="mt-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="col-span-1">
              <ChainIntegrityCard />
            </div>
            <div className="col-span-2">
              <SecurityStats />
            </div>
          </div>
        </TabsContent>

        <TabsContent value="explorer" className="mt-6">
          <AuditExplorer />
        </TabsContent>

        <TabsContent value="activity" className="mt-6">
          <ActivityViews />
        </TabsContent>

        <TabsContent value="alerts" className="mt-6">
          <InsiderInbox />
        </TabsContent>

        <TabsContent value="approvals" className="mt-6">
          <ApprovalsInbox />
        </TabsContent>

        <TabsContent value="reviews" className="mt-6">
          <RandomReviewQueue />
        </TabsContent>

        <TabsContent value="ledger" className="mt-6">
          <LedgerExplorer />
        </TabsContent>
      </Tabs>
    </div>
  );
}
