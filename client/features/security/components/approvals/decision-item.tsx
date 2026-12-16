"use client";

import React from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CheckCircle, Download, Eye, FileText, XCircle } from 'lucide-react';
import { caseLabel, formatBytes, humanize, isOpen } from './format';
import type { AccessDecision, AccessRequestItemData } from './types';

interface DecisionItemProps {
  item: AccessRequestItemData;
  choice: AccessDecision | undefined;
  note: string;
  onChoose: (decision: AccessDecision) => void;
  onNote: (note: string) => void;
}

const TONES = {
  APPROVED: ['border-emerald-500/40 bg-emerald-500/5', 'bg-emerald-600 hover:bg-emerald-700 text-white', 'text-emerald-600 hover:bg-emerald-500/10'],
  APPROVED_AS_VIEW: ['border-amber-500/40 bg-amber-500/5', 'bg-amber-600 hover:bg-amber-700 text-white', 'text-amber-600 hover:bg-amber-500/10'],
  DENIED: ['border-red-500/40 bg-red-500/5', 'bg-red-600 hover:bg-red-700 text-white', 'text-red-600 hover:bg-red-500/10'],
} as const;

/** One requested file, with the approver's choice for it. */
export function DecisionItem({ item, choice, note, onChoose, onNote }: DecisionItemProps) {
  const tone = choice && choice !== 'INFO_REQUESTED' ? TONES[choice][0] : 'border-border bg-card';

  const button = (decision: keyof typeof TONES, label: string, icon: React.ReactNode) => (
    <Button
      size="sm"
      variant={choice === decision ? 'default' : 'outline'}
      onClick={() => onChoose(decision)}
      className={`h-8 px-2.5 text-xs font-semibold ${choice === decision ? TONES[decision][1] : TONES[decision][2]}`}
    >
      {icon}
      {label}
    </Button>
  );

  return (
    <div className={`p-3.5 rounded-xl border transition-all ${tone}`}>
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="space-y-1 flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <FileText className="w-4 h-4 text-primary shrink-0" />
            <span className="font-semibold text-xs sm:text-sm text-foreground truncate">{item.originalFileName}</span>
            {item.classification && (
              <Badge variant="outline" className="text-[10px]">
                {item.classification}
              </Badge>
            )}
            <Badge variant="secondary" className="text-[10px] font-mono">
              {formatBytes(item.sizeBytes)}
            </Badge>
          </div>
          <div className="text-xs text-muted-foreground flex flex-wrap items-center gap-3">
            <span>
              Originating Case: <span className="font-mono text-foreground">{caseLabel(item.originatingCase)}</span>
            </span>
            <span className="flex items-center gap-1 font-medium">
              Requested Access:
              {item.requestedLevel === 'DOWNLOAD' ? <Download className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
              <span className="text-foreground font-semibold">{item.requestedLevel}</span>
            </span>
          </div>
        </div>

        {isOpen(item) ? (
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {button('APPROVED', 'Approve', <CheckCircle className="w-3.5 h-3.5 mr-1" />)}
            {item.requestedLevel === 'DOWNLOAD' &&
              button('APPROVED_AS_VIEW', 'VIEW-Only', <Eye className="w-3.5 h-3.5 mr-1" />)}
            {button('DENIED', 'Deny', <XCircle className="w-3.5 h-3.5 mr-1" />)}
          </div>
        ) : (
          <Badge variant="outline" className="text-[10px] shrink-0">
            {humanize(item.status)}
            {item.decidedByName ? ` by ${item.decidedByName}` : ''}
          </Badge>
        )}
      </div>

      {isOpen(item) ? (
        <div className="mt-2.5 pt-2 border-t border-border/40">
          <Input
            placeholder="Item decision rationale / conditions..."
            value={note}
            maxLength={1000}
            onChange={(e) => onNote(e.target.value)}
            className="h-7 text-xs bg-background/80"
          />
        </div>
      ) : (
        item.decisionReason && <p className="mt-2 text-[11px] italic text-muted-foreground">{item.decisionReason}</p>
      )}
    </div>
  );
}
