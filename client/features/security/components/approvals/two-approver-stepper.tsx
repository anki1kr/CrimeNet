"use client";

import React from 'react';
import { Badge } from '@/components/ui/badge';
import { CheckCircle2, Clock, ShieldCheck, XCircle, Users } from 'lucide-react';
import type { ApprovalStepData } from './types';

interface TwoApproverStepperProps {
  steps: ApprovalStepData[];
  requiresTwoApprovers: boolean;
  className?: string;
}

export function TwoApproverStepper({
  steps,
  requiresTwoApprovers,
  className = '',
}: TwoApproverStepperProps) {
  const isDual = requiresTwoApprovers || steps.length > 1;

  return (
    <div className={`space-y-3 ${className}`}>
      <div className="flex items-center justify-between text-xs font-medium">
        <span className="flex items-center gap-1.5 text-muted-foreground">
          <Users className="w-3.5 h-3.5 text-primary" />
          {isDual ? 'Two-Approver Chain (X1 Rule)' : 'Direct Authorization Chain'}
        </span>
        {isDual && (
          <Badge variant="outline" className="text-[10px] bg-primary/5 text-primary border-primary/20">
            Dual Sign-Off Mandatory
          </Badge>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        {steps.map((step, idx) => {
          const isApproved = step.decision === 'APPROVED';
          const isDenied = step.decision === 'DENIED';
          const isPending = !step.decision || step.decision === 'PENDING';

          return (
            <div
              key={step.id || idx}
              className={`p-2.5 rounded-lg border text-xs transition-colors ${
                isApproved
                  ? 'bg-emerald-500/5 border-emerald-500/30 dark:bg-emerald-500/10'
                  : isDenied
                  ? 'bg-red-500/5 border-red-500/30 dark:bg-red-500/10'
                  : 'bg-muted/40 border-dashed border-border'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="font-semibold text-foreground flex items-center gap-1.5">
                  <span className="w-4 h-4 rounded-full bg-muted flex items-center justify-center text-[10px] font-bold">
                    {step.stepNumber}
                  </span>
                  {step.title}
                </span>

                {isApproved && (
                  <Badge variant="outline" className="text-[10px] bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    Approved
                  </Badge>
                )}
                {isDenied && (
                  <Badge variant="destructive" className="text-[10px] gap-1">
                    <XCircle className="w-3 h-3" />
                    Denied
                  </Badge>
                )}
                {isPending && (
                  <Badge variant="outline" className="text-[10px] text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/30 gap-1">
                    <Clock className="w-3 h-3" />
                    Pending
                  </Badge>
                )}
              </div>

              <div className="space-y-1 text-muted-foreground">
                <div className="flex items-center justify-between">
                  <span className="truncate">
                    {step.approverName ? (
                      <span className="font-medium text-foreground">{step.approverName}</span>
                    ) : (
                      <span className="italic">Awaiting {step.requiredRole.toLowerCase().replace('_', ' ')}</span>
                    )}
                  </span>
                  {step.approverBadge && (
                    <span className="font-mono text-[10px] text-muted-foreground">{step.approverBadge}</span>
                  )}
                </div>

                {step.mfaVerifiedAt && (
                  <div className="flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400">
                    <ShieldCheck className="w-3 h-3 text-emerald-500" />
                    <span>MFA Verified ({new Date(step.mfaVerifiedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})</span>
                  </div>
                )}

                {step.note && (
                  <p className="text-[11px] italic bg-background/60 p-1.5 rounded border border-border/50 text-foreground/80">
                    &quot;{step.note}&quot;
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
