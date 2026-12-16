'use client';

import React, { useState } from 'react';
import { AlertTriangle, Building2, Calendar, Check, Clock, Copy, Lock, Scale, ShieldAlert, Users } from 'lucide-react';
import { ClassificationBadge } from '@/components/sentinel/core/classification-badge';
import { StatusPill, type StatusVariant } from '@/components/sentinel/core/status-pill';
import { Badge } from '@/components/ui/badge';
import type { CaseDetails, CaseOfficer, CaseStatus, OffenceSectionItem } from '../../api/case-overview';
import { firLabel, formatIST, humanise } from '../../lib/format';

export interface CaseHeaderProps {
  details: CaseDetails;
  sections: OffenceSectionItem[];
  officers: CaseOfficer[];
  className?: string;
}

const statusVariantMap: Record<CaseStatus, StatusVariant> = {
  OPEN: 'info',
  UNDER_INVESTIGATION: 'warning',
  CLOSED: 'success',
  ARCHIVED: 'error',
};

export function CaseHeader({ details, sections, officers, className = '' }: CaseHeaderProps) {
  const [copied, setCopied] = useState(false);
  const fir = firLabel(details.firNumber, details.firYear);
  const station = details.policeStation;

  const handleCopyFir = () => {
    void navigator.clipboard.writeText(station ? `${fir} - ${station.name}` : fir).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div className={`rounded-xl border border-border/60 bg-card p-6 shadow-sm space-y-4 ${className}`}>
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 border-b border-border/40 pb-5">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono text-2xl font-bold tracking-tight text-foreground">{fir}</span>
            <button
              onClick={handleCopyFir}
              title="Copy FIR identifier"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-mono bg-muted hover:bg-muted/80 text-muted-foreground"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
            <StatusPill status={statusVariantMap[details.status]} label={humanise(details.status)} />
            <ClassificationBadge level={details.classification} />
            {details.legalHold && (
              <Badge variant="destructive" className="inline-flex items-center gap-1 font-mono text-xs uppercase">
                <Lock className="w-3 h-3" /> Legal Hold Active
              </Badge>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
            <div className="flex items-center gap-1.5 font-medium text-foreground">
              <Building2 className="w-4 h-4 text-primary" />
              <span>{station ? station.name : 'Police station not recorded'}</span>
              {station && (
                <span className="text-muted-foreground font-normal">
                  ({station.district}, {station.state})
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 font-mono text-xs">
              <Calendar className="w-3.5 h-3.5" />
              <span>Registered: {formatIST(details.registeredAt)}</span>
            </div>
            <div className="flex items-center gap-1.5 font-mono text-xs">
              <Clock className="w-3.5 h-3.5" />
              <span>Occurred: {formatIST(details.occurredAt)}</span>
            </div>
          </div>
        </div>

        <div className="bg-muted/40 px-3.5 py-2.5 rounded-lg border border-border/50 shrink-0 space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <Users className="w-3.5 h-3.5" /> Assigned officers
          </div>
          {officers.length === 0 ? (
            <p className="text-xs text-muted-foreground">No officer is assigned.</p>
          ) : (
            <ul className="space-y-0.5">
              {officers.map((officer) => (
                <li key={officer.id} className="text-xs text-foreground">
                  <span className="font-medium">{officer.name}</span>{' '}
                  <span className="text-muted-foreground">
                    {humanise(officer.assignmentRole)}
                    {officer.userRole ? `, ${humanise(officer.userRole)}` : ''}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground uppercase tracking-wider mr-1">
          <Scale className="w-3.5 h-3.5 text-primary" />
          <span>Offence sections:</span>
        </div>
        {sections.length === 0 ? (
          <span className="text-xs text-muted-foreground">None recorded.</span>
        ) : (
          sections.map((section) => (
            <span key={section.id} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs">
              <span className="font-mono text-foreground font-semibold">{section.code}</span>
              {section.ipcEquivalent && (
                <span className="font-mono text-[11px] text-muted-foreground">({section.ipcEquivalent})</span>
              )}
              <span className="text-muted-foreground">{section.title}</span>
              {section.isHeinous && <AlertTriangle aria-label="Heinous offence" className="w-3 h-3 text-rose-500" />}
              {section.isSexualOffence && (
                <ShieldAlert aria-label="Sexual offence, identity protected" className="w-3 h-3 text-amber-500" />
              )}
            </span>
          ))
        )}
        <span className="ml-auto text-xs text-muted-foreground font-mono bg-muted/30 px-2.5 py-1 rounded border border-border/40">
          Offence type: <span className="font-semibold text-foreground">{details.offenseType}</span>
        </span>
      </div>

      <p className="text-sm text-foreground/90 whitespace-pre-wrap border-t border-border/40 pt-3">{details.narrative}</p>
    </div>
  );
}
