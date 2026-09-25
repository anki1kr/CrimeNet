'use client';

import React, { useState } from 'react';
import { 
  Building2, 
  Calendar, 
  Clock, 
  Copy, 
  Check, 
  Scale, 
  ShieldAlert, 
  Lock, 
  FileText, 
  AlertTriangle,
  BadgeAlert
} from 'lucide-react';
import { ClassificationBadge, type ClassificationType } from '@/components/sentinel/core/classification-badge';
import { StatusPill, type StatusVariant } from '@/components/sentinel/core/status-pill';
import { AvatarStack, type SubjectAvatar } from '@/components/sentinel/core/avatar-stack';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

export interface OffenceSectionItem {
  id: string;
  code: string; // e.g. "BNS-103(1)", "BNS-318(4)", "BNS-64"
  act: 'BNS' | 'BNSS' | 'IPC' | 'SPECIAL';
  title: string;
  ipcEquivalent?: string | null;
  category?: string | null;
  isSexualOffence?: boolean;
  isHeinous?: boolean;
  severityWeight?: number;
}

export interface CaseOfficer {
  id: string;
  name: string;
  badgeNumber?: string;
  rank: string; // e.g. "Inspector / IO", "Supervisory ACP", "SHO"
  avatarUrl?: string;
  initials?: string;
  role: 'LEAD_IO' | 'SUPERVISOR' | 'DUTY_OFFICER' | 'ANALYST';
}

export interface CaseHeaderData {
  id: string;
  firNumber: string;
  firYear: number;
  policeStationName: string;
  policeStationCode?: string;
  district?: string;
  state?: string;
  classification: ClassificationType;
  status: 'OPEN' | 'UNDER_INVESTIGATION' | 'CLOSED' | 'ARCHIVED';
  legalHold?: boolean;
  occurredAt?: string | Date;
  registeredAt?: string | Date;
  primaryOffence?: string;
  offenceSections?: OffenceSectionItem[];
  officers?: CaseOfficer[];
}

export interface CaseHeaderProps {
  data: CaseHeaderData;
  className?: string;
}

const statusVariantMap: Record<string, StatusVariant> = {
  OPEN: 'info',
  UNDER_INVESTIGATION: 'warning',
  CLOSED: 'success',
  ARCHIVED: 'error',
};

const actBadgeColors: Record<string, string> = {
  BNS: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
  BNSS: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20',
  IPC: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
  SPECIAL: 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20',
};

export function CaseHeader({ data, className = '' }: CaseHeaderProps) {
  const [copied, setCopied] = useState(false);

  const firFullId = `FIR No. ${data.firNumber}/${data.firYear}`;

  const handleCopyFir = () => {
    navigator.clipboard.writeText(`${firFullId} - ${data.policeStationName}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const officers: SubjectAvatar[] = ((data.officers as any[]) || [
    { id: '1', name: 'Insp. Vikram Rathore', rank: 'Lead IO', initials: 'VR' },
    { id: '2', name: 'ACP Ananya Sharma', rank: 'Supervisory Officer', initials: 'AS' },
    { id: '3', name: 'SI Rajesh Verma', rank: 'Duty Officer', initials: 'RV' },
  ]).map((off) => ({
    id: off.id,
    name: `${off.name} (${off.rank})`,
    initials: off.initials || off.name.split(' ').map((n: string) => n[0]).join('').slice(0, 2),
    imageUrl: off.avatarUrl,
  }));

  const formatIST = (dateStr?: string | Date) => {
    if (!dateStr) return 'N/A';
    try {
      const d = typeof dateStr === 'string' ? new Date(dateStr) : dateStr;
      return new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(d) + ' IST';
    } catch {
      return String(dateStr);
    }
  };

  const sections: OffenceSectionItem[] = data.offenceSections?.length
    ? data.offenceSections
    : [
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
      ];

  return (
    <div className={`rounded-xl border border-border/60 bg-card p-6 shadow-sm ${className}`}>
      {/* Top Bar: FIR / Station / Badges */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 border-b border-border/40 pb-5">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono text-2xl font-bold tracking-tight text-foreground">
              {firFullId}
            </span>
            <button
              onClick={handleCopyFir}
              title="Copy FIR identifier"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-mono bg-muted hover:bg-muted/80 text-muted-foreground transition-colors"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
            <StatusPill 
              status={statusVariantMap[data.status] || 'info'} 
              label={data.status.replace(/_/g, ' ')} 
            />
            <ClassificationBadge level={data.classification || 'ROUTINE'} />
            {data.legalHold && (
              <Badge variant="destructive" className="inline-flex items-center gap-1 font-mono text-xs uppercase">
                <Lock className="w-3 h-3" /> Legal Hold Active
              </Badge>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
            <div className="flex items-center gap-1.5 font-medium text-foreground">
              <Building2 className="w-4 h-4 text-primary" />
              <span>{data.policeStationName}</span>
              {data.district && <span className="text-muted-foreground font-normal">({data.district})</span>}
            </div>
            <span className="text-border">•</span>
            <div className="flex items-center gap-1.5 font-mono text-xs">
              <Calendar className="w-3.5 h-3.5 text-muted-foreground" />
              <span>Registered: {formatIST(data.registeredAt || new Date().toISOString())}</span>
            </div>
            {data.occurredAt && (
              <>
                <span className="text-border">•</span>
                <div className="flex items-center gap-1.5 font-mono text-xs">
                  <Clock className="w-3.5 h-3.5 text-muted-foreground" />
                  <span>Occurred: {formatIST(data.occurredAt)}</span>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Investigation Team & Owners */}
        <div className="flex items-center gap-3 bg-muted/40 px-3.5 py-2.5 rounded-lg border border-border/50 shrink-0">
          <div className="text-right">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Investigation Team
            </div>
            <div className="text-xs font-medium text-foreground">
              Lead: {data.officers?.[0]?.name || 'Insp. Vikram Rathore'}
            </div>
          </div>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger>
                <div className="cursor-pointer">
                  <AvatarStack subjects={officers} maxCount={3} />
                </div>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-xs space-y-1 p-2">
                <p className="font-semibold text-foreground border-b pb-1">Assigned Officers</p>
                {officers.map((off) => (
                  <p key={off.id} className="text-muted-foreground">{off.name}</p>
                ))}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </div>

      {/* Bottom Bar: P22 Offence Catalogue Sections */}
      <div className="mt-4 pt-1 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground uppercase tracking-wider mr-1">
            <Scale className="w-3.5 h-3.5 text-primary" />
            <span>Offence Sections (P22):</span>
          </div>

          <TooltipProvider>
            {sections.map((section) => {
              const actStyle = actBadgeColors[section.act] || actBadgeColors.SPECIAL;
              return (
                <Tooltip key={section.id}>
                  <TooltipTrigger>
                    <div className="cursor-help inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-mono font-medium transition-all hover:border-foreground/40 bg-card">
                      <span className={`px-1 py-0.2 rounded text-[10px] font-bold border ${actStyle}`}>
                        {section.act}
                      </span>
                      <span className="text-foreground font-semibold">{section.code}</span>
                      {section.ipcEquivalent && (
                        <span className="text-[11px] text-muted-foreground">
                          ({section.ipcEquivalent})
                        </span>
                      )}
                      {section.isHeinous && (
                        <span title="Heinous Offence" className="text-rose-500 font-bold ml-0.5">
                          <AlertTriangle className="w-3 h-3 inline" />
                        </span>
                      )}
                      {section.isSexualOffence && (
                        <span title="Sensitive Sexual Offence (BNS 64-71) - Identity Protected" className="text-amber-500 font-bold ml-0.5">
                          <ShieldAlert className="w-3 h-3 inline" />
                        </span>
                      )}
                    </div>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="max-w-xs text-xs space-y-1">
                    <p className="font-semibold text-foreground">{section.code}: {section.title}</p>
                    {section.ipcEquivalent && (
                      <p className="text-muted-foreground font-mono">Legacy Equivalent: {section.ipcEquivalent}</p>
                    )}
                    {section.category && (
                      <p className="text-muted-foreground">Category: {section.category.replace(/_/g, ' ')}</p>
                    )}
                    {section.isSexualOffence && (
                      <p className="text-amber-500 font-medium">Identity masking strictly enforced under BNS Section 72.</p>
                    )}
                    {section.isHeinous && (
                      <p className="text-rose-500 font-medium">Heinous classification: priority forensic chain mandated.</p>
                    )}
                  </TooltipContent>
                </Tooltip>
              );
            })}
          </TooltipProvider>
        </div>

        {data.primaryOffence && (
          <div className="text-xs text-muted-foreground font-mono bg-muted/30 px-2.5 py-1 rounded border border-border/40 shrink-0">
            Primary Tag: <span className="font-semibold text-foreground">{data.primaryOffence}</span>
          </div>
        )}
      </div>
    </div>
  );
}
