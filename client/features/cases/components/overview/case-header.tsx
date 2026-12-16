'use client';

import React from 'react';
import { AlertTriangle, Building2, Calendar, Clock, Scale, ShieldAlert, Users } from 'lucide-react';
import type { CaseDetails, CaseOfficer, OffenceSectionItem } from '../../api/case-overview';
import { formatIST, humanise, sectionName } from '../../lib/format';

export interface CaseHeaderProps {
  details: CaseDetails;
  sections: OffenceSectionItem[];
  officers: CaseOfficer[];
  className?: string;
}

export function CaseHeader({ details, sections, officers, className = '' }: CaseHeaderProps) {
  const station = details.policeStation;

  return (
    <div className={`space-y-4 border-b border-border pb-5 ${className}`}>
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div className="space-y-2">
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

        <div className="shrink-0 space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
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
        <div className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground mr-1">
          <Scale className="w-3.5 h-3.5 text-primary" />
          <span>Offence sections:</span>
        </div>
        {sections.length === 0 ? (
          <span className="text-xs text-muted-foreground">None recorded.</span>
        ) : (
          sections.map((section) => (
            <span key={section.id} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs">
              <span className="font-mono text-foreground font-semibold">{sectionName(section.code, section.act)}</span>
              {section.ipcEquivalent && section.ipcEquivalent !== 'N/A' && (
                <span className="font-mono text-[11px] text-muted-foreground">(was {sectionName(section.ipcEquivalent)})</span>
              )}
              <span className="text-muted-foreground">{section.title}</span>
              {section.isHeinous && <AlertTriangle aria-label="Heinous offence" className="w-3 h-3 text-rose-500" />}
              {section.isSexualOffence && (
                <ShieldAlert aria-label="Sexual offence, identity protected" className="w-3 h-3 text-amber-500" />
              )}
            </span>
          ))
        )}
        <span className="ml-auto text-xs text-muted-foreground">
          Offence type: <span className="font-semibold text-foreground">{humanise(details.offenseType)}</span>
        </span>
      </div>

      <p className="max-w-[70ch] text-sm text-foreground/90 whitespace-pre-wrap">{details.narrative}</p>
    </div>
  );
}
