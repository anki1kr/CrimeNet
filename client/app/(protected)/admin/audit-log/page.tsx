"use client";

import React, { useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ChainIntegrityCard } from '@/features/security/components/overview/chain-integrity-card';
import { SecurityStats } from '@/features/security/components/overview/security-stats';
import { AuditExplorer } from '@/features/security/components/explorer/audit-explorer';
import { SecurityAlerts } from '@/features/security/components/alerts/security-alerts';
import { useCan } from '@/lib/hooks/use-can';
import { LedgerExplorer } from '@/features/security/components/ledger/ledger-explorer';

export default function AuditLogPage() {
  const [activeTab, setActiveTab] = useState('overview');
  const canHandleAlerts = useCan('insider', 'manage');

  return (
    <div className="flex flex-col gap-6 p-4 md:p-8 max-w-[1600px] mx-auto w-full">
      <div>
        <h1 className="text-2xl font-semibold">Audit log</h1>
        <p className="text-muted-foreground">
          Who did what, checked against the hash chain, and the alerts raised about it.
        </p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="w-full justify-start overflow-x-auto border-b rounded-none bg-transparent p-0 pb-px">
          <TabsTrigger value="overview" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent">Overview</TabsTrigger>
          <TabsTrigger value="explorer" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent">Entries</TabsTrigger>
          {canHandleAlerts && <TabsTrigger value="alerts" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent">Alerts</TabsTrigger>}
          <TabsTrigger value="ledger" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent">Ledger</TabsTrigger>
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

        {canHandleAlerts && (
          <TabsContent value="alerts" className="mt-6">
            <SecurityAlerts />
          </TabsContent>
        )}

        <TabsContent value="ledger" className="mt-6">
          <LedgerExplorer />
        </TabsContent>
      </Tabs>
    </div>
  );
}
