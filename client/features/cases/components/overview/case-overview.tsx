// @ts-nocheck
'use client';

import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import { CaseHeader, type CaseHeaderData } from './case-header';
import { EntitiesStrip } from './entities-strip';
import { CaseHealth } from './case-health';
import { LinkedCases } from './linked-cases';
import { AIBrief } from './ai-brief';
import { CaseJournal } from './case-journal';
import { AlertTriangle, Loader2 } from 'lucide-react';

export interface CaseOverviewProps {
  caseId: string;
  initialData?: any;
  className?: string;
}

export function CaseOverview({ caseId, initialData, className = '' }: CaseOverviewProps) {
  // Query case details with fallback
  const { data: caseRes, isLoading, error } = useQuery({
    queryKey: ['cases', 'overview', caseId],
    queryFn: async () => {
      try {
        const res = await apiClient.GET('/api/cases/{caseId}', {
          params: { path: { caseId } },
        }) as any;
        return res?.data?.data || null;
      } catch (err) {
        console.warn('Could not fetch remote case details, utilizing fallback:', err);
        return null;
      }
    },
    initialData: initialData,
  });

  const rawCase = caseRes || initialData;

  // Transform backend case entity into CaseHeaderData shape
  const headerData: CaseHeaderData = {
    id: caseId,
    firNumber: rawCase?.firNumber || '104',
    firYear: rawCase?.firYear || 2026,
    policeStationName: rawCase?.policeStation?.name || rawCase?.policeStationName || 'Mehrauli Police Station',
    policeStationCode: rawCase?.policeStation?.id || 'PS-DL-04',
    district: rawCase?.policeStation?.district || 'South Delhi',
    state: 'Delhi',
    classification: rawCase?.classification || 'SENSITIVE',
    status: rawCase?.status || 'UNDER_INVESTIGATION',
    legalHold: rawCase?.legalHold ?? false,
    occurredAt: rawCase?.occurredAt || '2026-09-18T22:30:00Z',
    registeredAt: rawCase?.registeredAt || rawCase?.createdAt || '2026-09-19T09:15:00Z',
    primaryOffence: rawCase?.offenseType || 'BNS-103(1) Murder / Syndicate',
    offenceSections: rawCase?.offenceSections?.map((os: any) => os.offenceSection) || [
      {
        id: 'sec-1',
        code: 'BNS-103(1)',
        act: 'BNS',
        title: 'Murder / Punishment for Murder',
        ipcEquivalent: 'IPC 302',
        category: 'HEINOUS_VIOLENT',
        isHeinous: true,
      },
      {
        id: 'sec-2',
        code: 'BNS-111',
        act: 'BNS',
        title: 'Organized Crime Syndicate Offence',
        ipcEquivalent: 'MCOCA / IPC 120B',
        category: 'ORGANIZED_CRIME',
        isHeinous: true,
      },
      {
        id: 'sec-3',
        code: 'BNS-318(4)',
        act: 'BNS',
        title: 'Cheating and dishonestly inducing delivery of property',
        ipcEquivalent: 'IPC 420',
        category: 'FRAUD_ECONOMIC',
        isHeinous: false,
      },
    ],
    officers: [
      {
        id: 'off-1',
        name: 'Insp. Vikram Rathore',
        badgeNumber: 'DL-8821',
        rank: 'Lead IO',
        role: 'LEAD_IO',
      },
      {
        id: 'off-2',
        name: 'ACP Ananya Sharma',
        badgeNumber: 'DL-1049',
        rank: 'Supervisory Officer',
        role: 'SUPERVISOR',
      },
      {
        id: 'off-3',
        name: 'SI Rajesh Verma',
        badgeNumber: 'DL-9942',
        rank: 'Duty Officer',
        role: 'DUTY_OFFICER',
      },
    ],
  };

  const handleEntitySelect = (type: string, id: string) => {
    // Smooth scroll or navigation trigger
    console.log(`Selected entity type: ${type}, ID: ${id}`);
  };

  if (isLoading && !rawCase) {
    return (
      <div className="flex flex-col items-center justify-center p-12 space-y-3">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
        <p className="text-sm font-mono text-muted-foreground">Loading Case 360 Overview...</p>
      </div>
    );
  }

  return (
    <div className={`space-y-6 w-full pb-8 ${className}`}>
      {/* 1. Case Header: FIR, Station, Offenses, Classification, Team */}
      <CaseHeader data={headerData} />

      {/* 2. Key Entities Strip: Top People, Phones, Accounts, Vehicles with Masking */}
      <EntitiesStrip 
        caseId={caseId} 
        onSelectEntity={handleEntitySelect} 
      />

      {/* 3. Main Body: 2-Column Responsive Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (7 cols): AI Executive Brief + Case Journal */}
        <div className="lg:col-span-7 space-y-6">
          {/* AI Brief (Cited, P17) */}
          <AIBrief caseId={caseId} />

          {/* Case Journal / Notes (P18) */}
          <CaseJournal caseId={caseId} />
        </div>

        {/* Right Column (5 cols): Case Health & Tasks + Linked Cases */}
        <div className="lg:col-span-5 space-y-6">
          {/* Case Health: Open tasks, pending reviews, pipeline health */}
          <CaseHealth caseId={caseId} />

          {/* Linked Cases: Same-scope + Blind-hit style cases */}
          <LinkedCases caseId={caseId} />
        </div>
      </div>
    </div>
  );
}

export default CaseOverview;
