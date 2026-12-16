"use client";

import React from 'react';
import { Badge } from '@/components/ui/badge';
import { CheckCircle2, Clock, XCircle, Users } from 'lucide-react';
import { humanize } from './format';
import type { ApprovalDecisionData } from './types';

interface TwoApproverStepperProps {
  decisions: ApprovalDecisionData[];
  requiresTwoApprovers: boolean;
  className?: string;
}

/** The approver decisions the server has recorded for a request. */
export function TwoApproverStepper({ decisions, requiresTwoApprovers, className = '' }: TwoApproverStepperProps) {
  return (
    <div className={`space-y-2 ${className}`}>
      <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Users className="w-3.5 h-3.5 text-primary" />
        {requiresTwoApprovers ? 'Two-Approver Chain' : 'Approval Chain'}
      </div>
      {requiresTwoApprovers && (
        <p className="text-[11px] text-amber-600 dark:text-amber-400">
          Policy asks for two approvers, but the server currently applies each item decision at once.
        </p>
      )}

      {decisions.length === 0 ? (
        <p className="text-xs italic text-muted-foreground">No decisions recorded yet.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {decisions.map((step) => {
            const approved = step.decision === 'APPROVED' || step.decision === 'APPROVED_AS_VIEW';
            const denied = step.decision === 'DENIED';
            const Icon = approved ? CheckCircle2 : denied ? XCircle : Clock;
            return (
              <div
                key={step.id}
                className={`p-2.5 rounded-lg border text-xs space-y-1 ${
                  approved
                    ? 'bg-emerald-500/5 border-emerald-500/30 dark:bg-emerald-500/10'
                    : denied
                      ? 'bg-red-500/5 border-red-500/30 dark:bg-red-500/10'
                      : 'bg-muted/40 border-dashed border-border'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-foreground truncate">{step.approverName}</span>
                  <Badge variant={denied ? 'destructive' : 'outline'} className="text-[10px] gap-1">
                    <Icon className="w-3 h-3" />
                    {humanize(step.decision ?? 'PENDING')}
                  </Badge>
                </div>
                {step.decidedAt && (
                  <p className="text-[11px] text-muted-foreground">{new Date(step.decidedAt).toLocaleString()}</p>
                )}
                {step.note && (
                  <p className="text-[11px] italic bg-background/60 p-1.5 rounded border border-border/50 text-foreground/80">
                    &quot;{step.note}&quot;
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
