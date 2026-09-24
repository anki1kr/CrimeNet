// @ts-nocheck
'use client';

import React, { useState } from 'react';
import { 
  Link2, 
  ShieldAlert, 
  Lock, 
  Building2, 
  ExternalLink, 
  EyeOff, 
  Send, 
  Check, 
  AlertCircle, 
  Calendar, 
  Info,
  ChevronRight,
  ShieldCheck
} from 'lucide-react';
import { StatusPill } from '@/components/sentinel/core/status-pill';
import { RiskChip, type RiskLevel } from '@/components/sentinel/core/risk-chip';
import { ClassificationBadge, type ClassificationType } from '@/components/sentinel/core/classification-badge';
import { EmptyState } from '@/components/sentinel/core/empty-state';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';

export interface AccessibleLinkedCase {
  id: string;
  firNumber: string;
  firYear: number;
  policeStationName: string;
  offenceCategory: string;
  classification: ClassificationType;
  matchReason: string;
  matchScore: number; // e.g. 0.94
  status: 'OPEN' | 'UNDER_INVESTIGATION' | 'CLOSED';
  lastActivity: string;
}

export interface BlindHitLinkedCase {
  id: string;
  evidenceFileId?: string;
  exists: true;
  originatingStationId: string;
  originatingStationName: string;
  offenceCategory: string;
  yearRange: { from: number; to: number };
  matchType: string;
  confidenceScore: number; // e.g. 0.88
  dutyDeskContact?: string;
  requestAccessAction?: string;
}

export interface LinkedCasesProps {
  caseId: string;
  accessibleCases?: AccessibleLinkedCase[];
  blindHits?: BlindHitLinkedCase[];
  onNavigateToCase?: (caseId: string) => void;
  onRequestAccessSubmitted?: (hitId: string, reason: string) => void;
  className?: string;
}

export function LinkedCases({
  caseId,
  accessibleCases: initialAccessible,
  blindHits: initialBlindHits,
  onNavigateToCase,
  onRequestAccessSubmitted,
  className = '',
}: LinkedCasesProps) {
  const [selectedBlindHit, setSelectedBlindHit] = useState<BlindHitLinkedCase | null>(null);
  const [requestReason, setRequestReason] = useState('');
  const [orderRef, setOrderRef] = useState('');
  const [submittedHits, setSubmittedHits] = useState<Record<string, boolean>>({});

  const accessibleCases: AccessibleLinkedCase[] = initialAccessible || [
    {
      id: 'case-99',
      firNumber: '88/2026',
      firYear: 2026,
      policeStationName: 'Connaught Place PS',
      offenceCategory: 'BNS-111 / ORGANIZED CRIME',
      classification: 'SENSITIVE',
      matchReason: 'Shared Suspect: Rajesh Kumar @ Pehelwan fingerprint match (98.2% biometric parity)',
      matchScore: 0.98,
      status: 'UNDER_INVESTIGATION',
      lastActivity: 'Yesterday',
    },
    {
      id: 'case-104',
      firNumber: '112/2025',
      firYear: 2025,
      policeStationName: 'Hauz Khas PS',
      offenceCategory: 'BNS-318(4) / CHEATING',
      classification: 'ROUTINE',
      matchReason: 'Matching IMEI 864209048123901 present in both CDR tower logs',
      matchScore: 0.91,
      status: 'OPEN',
      lastActivity: '3 days ago',
    },
  ];

  const blindHits: BlindHitLinkedCase[] = initialBlindHits || [
    {
      id: 'bh-201',
      evidenceFileId: 'evd-cross-77',
      exists: true,
      originatingStationId: 'ps-telangana-02',
      originatingStationName: 'Cyber Crime PS, Cyberabad',
      offenceCategory: 'FINANCIAL_SYNDICATE_FRAUD (BNS-318 / IT ACT 66D)',
      yearRange: { from: 2025, to: 2026 },
      matchType: 'Co-occurrence Graph: Shared Beneficiary Bank Account & Crypto Transit Node',
      confidenceScore: 0.89,
      dutyDeskContact: '+91 40 2785 2400 (Duty Officer Desk)',
      requestAccessAction: '/api/access-requests?targetCase=bh-201',
    },
    {
      id: 'bh-202',
      evidenceFileId: 'evd-cross-92',
      exists: true,
      originatingStationId: 'ps-mum-crime',
      originatingStationName: 'Crime Branch Unit IX, Mumbai',
      offenceCategory: 'HEINOUS_CONSPIRACY (BNS-61 / BNS-111)',
      yearRange: { from: 2024, to: 2025 },
      matchType: 'Voice Biometric & Fastag Toll Vector Proximity Match',
      confidenceScore: 0.84,
      dutyDeskContact: '+91 22 2262 0826 (Control Room)',
      requestAccessAction: '/api/access-requests?targetCase=bh-202',
    },
  ];

  const handleOpenRequestModal = (hit: BlindHitLinkedCase) => {
    setSelectedBlindHit(hit);
    setRequestReason('');
    setOrderRef('');
  };

  const handleSubmitRequest = () => {
    if (!selectedBlindHit) return;
    setSubmittedHits((prev) => ({ ...prev, [selectedBlindHit.id]: true }));
    onRequestAccessSubmitted?.(selectedBlindHit.id, requestReason);
    setSelectedBlindHit(null);
  };

  const hasNoLinks = accessibleCases.length === 0 && blindHits.length === 0;

  return (
    <div className={`rounded-xl border border-border/60 bg-card p-5 shadow-sm space-y-5 ${className}`}>
      {/* Section Header */}
      <div className="flex items-center justify-between border-b border-border/40 pb-3">
        <div className="flex items-center gap-2">
          <Link2 className="w-4 h-4 text-primary" />
          <h3 className="text-sm font-semibold tracking-wide uppercase text-foreground">
            Linked Investigations & Blind Hits
          </h3>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="font-mono text-xs">
            {accessibleCases.length} Accessible
          </Badge>
          <Badge variant="secondary" className="font-mono text-xs bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20">
            {blindHits.length} Blind Hits
          </Badge>
        </div>
      </div>

      {hasNoLinks ? (
        <EmptyState
          title="No Cross-Case Links Detected"
          description="Vector entity co-occurrence has not flagged common entities across police stations for this case."
        />
      ) : (
        <div className="space-y-4">
          {/* SECTION 1: SAME-SCOPE ACCESSIBLE CASES */}
          {accessibleCases.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                <span>Station Scope / Shared Access Cases</span>
              </div>

              <div className="space-y-2">
                {accessibleCases.map((c) => (
                  <div
                    key={c.id}
                    className="p-3.5 rounded-lg border border-border/60 bg-muted/20 hover:border-primary/40 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-3"
                  >
                    <div className="space-y-1.5 flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-sm text-foreground">
                          FIR No. {c.firNumber}
                        </span>
                        <ClassificationBadge level={c.classification} />
                        <StatusPill
                          status={c.status === 'CLOSED' ? 'success' : 'info'}
                          label={c.status.replace(/_/g, ' ')}
                        />
                        <span className="font-mono text-xs text-emerald-500 font-semibold">
                          {Math.round(c.matchScore * 100)}% Match
                        </span>
                      </div>

                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Building2 className="w-3.5 h-3.5 text-muted-foreground" />
                        <span className="font-medium text-foreground">{c.policeStationName}</span>
                        <span>•</span>
                        <span>Offence: {c.offenceCategory}</span>
                      </div>

                      <p className="text-xs text-foreground/80 font-mono bg-background/50 p-2 rounded border border-border/40">
                        {c.matchReason}
                      </p>
                    </div>

                    <div className="shrink-0 self-end md:self-center">
                      <Button
                        size="sm"
                        variant="outline"
                        className="gap-1.5 text-xs font-medium"
                        onClick={() => onNavigateToCase ? onNavigateToCase(c.id) : window.location.assign(`/cases/${c.id}`)}
                      >
                        <span>Open Case</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SECTION 2: BLIND-HIT STYLE LINKED CASES */}
          {blindHits.length > 0 && (
            <div className="space-y-2.5 pt-2 border-t border-border/40">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  <EyeOff className="w-3.5 h-3.5" />
                  <span>X1 Blind Hits (Need-to-Know Protected)</span>
                </div>
                <span className="text-[11px] text-muted-foreground">
                  Zero PII disclosed prior to formal authorization
                </span>
              </div>

              <div className="space-y-2">
                {blindHits.map((hit) => {
                  const isSubmitted = submittedHits[hit.id];
                  return (
                    <div
                      key={hit.id}
                      className="p-3.5 rounded-lg border border-amber-500/30 bg-amber-500/5 hover:border-amber-500/50 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-3"
                    >
                      <div className="space-y-1.5 flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                            BLIND HIT #{hit.id.toUpperCase()}
                          </span>
                          <span className="font-mono text-xs font-semibold text-muted-foreground">
                            Year: {hit.yearRange.from}–{hit.yearRange.to}
                          </span>
                          <span className="font-mono text-xs text-amber-600 font-semibold">
                            {Math.round(hit.confidenceScore * 100)}% Link Probability
                          </span>
                        </div>

                        <div className="flex items-center gap-2 text-xs text-foreground font-medium">
                          <Building2 className="w-3.5 h-3.5 text-amber-500" />
                          <span>Originating Station: {hit.originatingStationName}</span>
                        </div>

                        <div className="text-xs text-muted-foreground font-mono">
                          Offence Category: <span className="text-foreground">{hit.offenceCategory}</span>
                        </div>

                        <p className="text-xs text-muted-foreground italic bg-background/40 p-2 rounded border border-border/30">
                          {hit.matchType}
                        </p>

                        {hit.dutyDeskContact && (
                          <div className="text-[11px] text-muted-foreground font-mono">
                            Duty Desk: {hit.dutyDeskContact}
                          </div>
                        )}
                      </div>

                      <div className="shrink-0 self-end md:self-center">
                        {isSubmitted ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-500 bg-emerald-500/10 px-3 py-1.5 rounded border border-emerald-500/20 font-mono">
                            <Check className="w-3.5 h-3.5" /> Request Sent
                          </span>
                        ) : (
                          <Button
                            size="sm"
                            className="gap-1.5 text-xs font-medium bg-amber-600 hover:bg-amber-700 text-white"
                            onClick={() => handleOpenRequestModal(hit)}
                          >
                            <Lock className="w-3.5 h-3.5" />
                            <span>Request Access</span>
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Access Request Dialog */}
      <Dialog open={!!selectedBlindHit} onOpenChange={(open) => !open && setSelectedBlindHit(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <Lock className="w-4 h-4 text-amber-500" />
              Request Cross-Scope Case Access
            </DialogTitle>
            <DialogDescription className="text-xs">
              Submitting this request alerts the Supervisory Officer and records an audit log under BNS and CrPC discovery mandates.
            </DialogDescription>
          </DialogHeader>

          {selectedBlindHit && (
            <div className="space-y-3.5 py-2">
              <div className="rounded bg-muted/40 p-2.5 text-xs space-y-1 font-mono">
                <div><strong>Target Station:</strong> {selectedBlindHit.originatingStationName}</div>
                <div><strong>Category:</strong> {selectedBlindHit.offenceCategory}</div>
                <div><strong>Link Pattern:</strong> {selectedBlindHit.matchType}</div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="orderRef" className="text-xs font-semibold">
                  Judicial / In-Charge Order Reference
                </Label>
                <Input
                  id="orderRef"
                  placeholder="e.g. IO-ORD/2026/042 or Court Order Case Ref"
                  value={orderRef}
                  onChange={(e) => setOrderRef(e.target.value)}
                  className="text-xs font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="reqReason" className="text-xs font-semibold">
                  Investigation Justification (Audit Logged)
                </Label>
                <Textarea
                  id="reqReason"
                  placeholder="Explain why accessing this external case record is essential to your current investigation..."
                  rows={3}
                  value={requestReason}
                  onChange={(e) => setRequestReason(e.target.value)}
                  className="text-xs"
                />
              </div>
            </div>
          )}

          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="ghost" size="sm" onClick={() => setSelectedBlindHit(null)}>
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={!requestReason.trim()}
              onClick={handleSubmitRequest}
              className="gap-1.5 bg-primary text-primary-foreground"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Submit Formal Request</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
