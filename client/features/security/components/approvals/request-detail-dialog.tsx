"use client";

import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { User, Briefcase, Layers } from 'lucide-react';
import { SlaCountdown } from './sla-countdown';
import { TwoApproverStepper } from './two-approver-stepper';
import { DecisionItem } from './decision-item';
import { ErrorNotice } from './query-state';
import { caseLabel, humanize, isOpen, shortId } from './format';
import type { AccessDecision, AccessRequestData, ItemDecisionInput } from './types';

interface RequestDetailDialogProps {
  request: AccessRequestData;
  /** A decision is being sent. */
  busy: boolean;
  /** The server's refusal of the last commit. */
  error: string | null;
  onClose: () => void;
  /** Resolves true once the server has accepted every decision. */
  onDecide: (request: AccessRequestData, decisions: Record<string, ItemDecisionInput>) => Promise<boolean>;
}

export function RequestDetailDialog({ request, busy, error, onClose, onDecide }: RequestDetailDialogProps) {
  const [choices, setChoices] = useState<Record<string, AccessDecision>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [comment, setComment] = useState('');

  const openItems = request.items.filter(isOpen);
  const chosen = openItems.filter((item) => choices[item.id]);
  const isUrgent = request.urgency === 'URGENT';

  const applyAll = (target: AccessDecision) => {
    const next: Record<string, AccessDecision> = {};
    for (const item of openItems) {
      next[item.id] = target === 'APPROVED_AS_VIEW' && item.requestedLevel === 'VIEW' ? 'APPROVED' : target;
    }
    setChoices(next);
  };

  const handleSubmit = async () => {
    const decisions: Record<string, ItemDecisionInput> = {};
    for (const item of chosen) {
      decisions[item.id] = {
        decision: choices[item.id]!,
        reason: notes[item.id]?.trim() || comment.trim() || undefined,
      };
    }
    if (await onDecide(request, decisions)) onClose();
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden">
        <DialogHeader className="p-4 sm:p-5 border-b bg-card">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <DialogTitle className="text-lg font-bold">Access Request #{shortId(request.id)}</DialogTitle>
                <Badge variant={isUrgent ? 'destructive' : 'secondary'} className="text-xs font-semibold">
                  {request.urgency}
                </Badge>
                <Badge variant="outline" className="text-xs font-mono">
                  {humanize(request.purposeCode)}
                </Badge>
              </div>
              <DialogDescription className="text-xs text-muted-foreground">
                Submitted on {new Date(request.requestedAt).toLocaleString()} • Requester: {request.requester.name}
              </DialogDescription>
            </div>
            <SlaCountdown slaDueAt={request.slaDueAt} urgency={request.urgency} />
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 text-sm">
          <div className="rounded-xl border bg-muted/20 p-4 space-y-3">
            <div className="flex items-center gap-2 font-semibold text-xs text-primary uppercase tracking-wider">
              <User className="w-3.5 h-3.5" />
              <span>Requester &amp; Case Context</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-muted-foreground">Requesting Officer:</span>
                <p className="font-medium text-foreground">
                  {request.requester.name}
                  {request.requester.role ? ` (${humanize(request.requester.role)})` : ''}
                </p>
                <p className="text-muted-foreground">{request.requester.stationName ?? '—'}</p>
              </div>

              <div>
                <span className="text-muted-foreground">Assigned Justification Case:</span>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <Briefcase className="w-3.5 h-3.5 text-primary" />
                  <span className="font-semibold font-mono text-foreground">{caseLabel(request.linkedCase)}</span>
                  <Badge variant="outline" className="text-[10px]">
                    {request.linkedCase.classification}
                  </Badge>
                </div>
                <p className="text-xs text-foreground/90 mt-1 line-clamp-2">{request.linkedCase.offenseType}</p>
              </div>
            </div>

            <div className="pt-2 border-t border-border/50">
              <span className="text-xs font-semibold text-muted-foreground">Justification Statement:</span>
              <p className="mt-1 text-xs text-foreground bg-background p-2.5 rounded-lg border leading-relaxed">
                &ldquo;{request.justification}&rdquo;
              </p>
            </div>
          </div>

          <TwoApproverStepper
            decisions={request.decisions}
            requiresTwoApprovers={request.requiresTwoApprovers === true}
          />

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-primary" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">
                  Requested Evidence Exhibits ({request.items.length})
                </h4>
              </div>
              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-muted-foreground mr-1">Batch:</span>
                <Button variant="outline" size="sm" onClick={() => applyAll('APPROVED')} className="h-7 px-2 text-[11px] text-emerald-600">
                  Approve All
                </Button>
                <Button variant="outline" size="sm" onClick={() => applyAll('APPROVED_AS_VIEW')} className="h-7 px-2 text-[11px] text-amber-600">
                  Downgrade All to VIEW
                </Button>
                <Button variant="outline" size="sm" onClick={() => applyAll('DENIED')} className="h-7 px-2 text-[11px] text-red-600">
                  Deny All
                </Button>
              </div>
            </div>

            <div className="space-y-3">
              {request.items.map((item) => (
                <DecisionItem
                  key={item.id}
                  item={item}
                  choice={choices[item.id]}
                  note={notes[item.id] ?? ''}
                  onChoose={(decision) => setChoices((prev) => ({ ...prev, [item.id]: decision }))}
                  onNote={(note) => setNotes((prev) => ({ ...prev, [item.id]: note }))}
                />
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-muted-foreground">
              Supervisor Endorsement &amp; Audit Comments
            </label>
            <Textarea
              placeholder="Saved as the recorded reason for items without their own rationale..."
              value={comment}
              maxLength={1000}
              onChange={(e) => setComment(e.target.value)}
              className="text-xs min-h-[70px] resize-none"
            />
          </div>
        </div>

        {error && (
          <div className="px-4 pt-3">
            <ErrorNotice message={error} />
          </div>
        )}

        <DialogFooter className="p-4 border-t bg-muted/30 flex flex-wrap items-center justify-end gap-2">
          <Button variant="outline" size="sm" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button
            size="sm"
            onClick={() => void handleSubmit()}
            disabled={busy || chosen.length === 0}
            className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold px-4"
          >
            {busy ? 'Recording Decision...' : 'Commit Approval Decisions'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
