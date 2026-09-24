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
import { Input } from '@/components/ui/input';
import {
  ShieldAlert,
  FileText,
  Eye,
  Download,
  CheckCircle,
  XCircle,
  FileCheck,
  User,
  Briefcase,
  Layers,
  Sparkles,
} from 'lucide-react';
import { SlaCountdown } from './sla-countdown';
import { TwoApproverStepper } from './two-approver-stepper';
import type {
  AccessRequestData,
  AccessItemStatus,
  AccessLevel,
} from './types';

interface RequestDetailDialogProps {
  request: AccessRequestData | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDecide: (
    requestId: string,
    itemDecisions: Record<string, { status: AccessItemStatus; reason: string }>,
    generalComment: string
  ) => void;
}

export function RequestDetailDialog({
  request,
  open,
  onOpenChange,
  onDecide,
}: RequestDetailDialogProps) {
  if (!request) return null;

  // Local state for each item's decision and reason
  const [decisions, setDecisions] = useState<
    Record<string, { status: AccessItemStatus; reason: string }>
  >(() => {
    const initial: Record<string, { status: AccessItemStatus; reason: string }> = {};
    for (const item of request.items) {
      initial[item.id] = {
        status: item.status,
        reason: item.decisionReason || '',
      };
    }
    return initial;
  });

  const [supervisorComment, setSupervisorComment] = useState(
    request.supervisorNotes || ''
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleItemDecision = (itemId: string, status: AccessItemStatus) => {
    setDecisions((prev) => ({
      ...prev,
      [itemId]: {
        ...prev[itemId],
        status,
      },
    }));
  };

  const handleItemReasonChange = (itemId: string, reason: string) => {
    setDecisions((prev) => ({
      ...prev,
      [itemId]: {
        ...prev[itemId],
        reason,
      },
    }));
  };

  const handleApplyAll = (targetStatus: AccessItemStatus) => {
    setDecisions((prev) => {
      const next = { ...prev };
      for (const item of request.items) {
        let finalStatus = targetStatus;
        if (targetStatus === 'APPROVED_AS_VIEW' && item.requestedLevel === 'VIEW') {
          finalStatus = 'APPROVED';
        }
        next[item.id] = {
          ...next[item.id],
          status: finalStatus,
        };
      }
      return next;
    });
  };

  const handleSubmit = async () => {
    setIsSubmitting(true);
    try {
      await onDecide(request.id, decisions, supervisorComment);
      onOpenChange(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const isUrgent = request.urgency === 'URGENT';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden">
        <DialogHeader className="p-4 sm:p-5 border-b bg-card">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <DialogTitle className="text-lg font-bold">
                  Access Request #{request.id.slice(-6).toUpperCase()}
                </DialogTitle>
                <Badge
                  variant={isUrgent ? 'destructive' : 'secondary'}
                  className="text-xs font-semibold"
                >
                  {request.urgency}
                </Badge>
                <Badge variant="outline" className="text-xs font-mono">
                  {request.purposeCode.replace('_', ' ')}
                </Badge>
              </div>
              <DialogDescription className="text-xs text-muted-foreground">
                Submitted on {new Date(request.requestedAt).toLocaleString()} • Requester:{' '}
                {request.requester.name} ({request.requester.badgeNumber})
              </DialogDescription>
            </div>

            <SlaCountdown
              slaDueAt={request.slaDueAt}
              urgency={request.urgency}
            />
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 text-sm">
          {/* Section 1: Requester Context */}
          <div className="rounded-xl border bg-muted/20 p-4 space-y-3">
            <div className="flex items-center gap-2 font-semibold text-xs text-primary uppercase tracking-wider">
              <User className="w-3.5 h-3.5" />
              <span>Requester &amp; Case Context</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="space-y-2">
                <div>
                  <span className="text-muted-foreground">Investigating Officer:</span>
                  <p className="font-medium text-foreground">
                    {request.requester.name} ({request.requester.rank})
                  </p>
                  <p className="text-muted-foreground">
                    Badge: <span className="font-mono">{request.requester.badgeNumber}</span> • {request.requester.station}
                  </p>
                  <p className="text-muted-foreground">{request.requester.phone}</p>
                </div>

                {request.requester.inquirySession && (
                  <div className="pt-1.5 border-t border-border/50 text-[11px]">
                    <span className="font-semibold text-foreground flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-amber-500" />
                      Preliminary Inquiry Session Active
                    </span>
                    <p className="text-muted-foreground">
                      Session ID: <span className="font-mono">{request.requester.inquirySession.id}</span> •
                      Daily Budget Used: {request.requester.inquirySession.budgetUsed}/10
                    </p>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <div>
                  <span className="text-muted-foreground">Assigned Justification Case:</span>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <Briefcase className="w-3.5 h-3.5 text-primary" />
                    <span className="font-semibold font-mono text-foreground">
                      {request.requester.linkedCase.caseNumber}
                    </span>
                    <Badge variant="outline" className="text-[10px]">
                      {request.requester.linkedCase.classification}
                    </Badge>
                  </div>
                  <p className="text-xs text-foreground/90 mt-1 line-clamp-2">
                    {request.requester.linkedCase.title}
                  </p>
                </div>

                <div className="pt-1.5 border-t border-border/50 text-[11px]">
                  <span className="text-muted-foreground font-semibold">Purpose Code:</span>{' '}
                  <span className="font-medium text-foreground">{request.purposeCode}</span>
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-border/50">
              <span className="text-xs font-semibold text-muted-foreground">Justification Statement:</span>
              <p className="mt-1 text-xs text-foreground bg-background p-2.5 rounded-lg border leading-relaxed">
                &ldquo;{request.justification}&rdquo;
              </p>
            </div>
          </div>

          {/* Section 2: Two-Approver Progress */}
          <TwoApproverStepper
            steps={request.approvalSteps}
            requiresTwoApprovers={request.requiresTwoApprovers}
          />

          {/* Section 3: Evidence Items Matrix */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-primary" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">
                  Requested Evidence Items ({request.items.length})
                </h4>
              </div>

              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-muted-foreground mr-1">Batch:</span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleApplyAll('APPROVED')}
                  className="h-7 px-2 text-[11px] text-emerald-600 hover:text-emerald-700"
                >
                  Approve All
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleApplyAll('APPROVED_AS_VIEW')}
                  className="h-7 px-2 text-[11px] text-amber-600 hover:text-amber-700"
                >
                  Downgrade All to VIEW
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleApplyAll('DENIED')}
                  className="h-7 px-2 text-[11px] text-red-600 hover:text-red-700"
                >
                  Deny All
                </Button>
              </div>
            </div>

            <div className="space-y-3">
              {request.items.map((item) => {
                const decision = decisions[item.id] || { status: item.status, reason: '' };
                const isItemApproved = decision.status === 'APPROVED';
                const isItemViewDowngraded = decision.status === 'APPROVED_AS_VIEW';
                const isItemDenied = decision.status === 'DENIED';

                return (
                  <div
                    key={item.id}
                    className={`p-3.5 rounded-xl border transition-all ${
                      isItemApproved
                        ? 'border-emerald-500/40 bg-emerald-500/5'
                        : isItemViewDowngraded
                        ? 'border-amber-500/40 bg-amber-500/5'
                        : isItemDenied
                        ? 'border-red-500/40 bg-red-500/5'
                        : 'border-border bg-card'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1 flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <FileText className="w-4 h-4 text-primary shrink-0" />
                          <span className="font-semibold text-xs sm:text-sm text-foreground truncate">
                            {item.originalFileName}
                          </span>
                          <Badge variant="outline" className="text-[10px]">
                            {item.classification}
                          </Badge>
                          <Badge variant="secondary" className="text-[10px] font-mono">
                            {item.fileSize}
                          </Badge>
                        </div>

                        <div className="text-xs text-muted-foreground flex flex-wrap items-center gap-3">
                          <span>
                            Originating Case:{' '}
                            <span className="font-mono text-foreground">{item.originatingCaseNumber}</span>
                          </span>
                          <span>•</span>
                          <span className="flex items-center gap-1 font-medium">
                            Requested Access:{' '}
                            {item.requestedLevel === 'DOWNLOAD' ? (
                              <span className="text-purple-600 dark:text-purple-400 font-semibold flex items-center gap-0.5">
                                <Download className="w-3 h-3" /> DOWNLOAD
                              </span>
                            ) : (
                              <span className="text-blue-600 dark:text-blue-400 font-semibold flex items-center gap-0.5">
                                <Eye className="w-3 h-3" /> VIEW
                              </span>
                            )}
                          </span>
                        </div>
                      </div>

                      {/* Decision buttons */}
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <Button
                          size="sm"
                          variant={isItemApproved ? 'default' : 'outline'}
                          onClick={() => handleItemDecision(item.id, 'APPROVED')}
                          className={`h-8 px-2.5 text-xs font-semibold ${
                            isItemApproved
                              ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                              : 'text-emerald-600 hover:bg-emerald-500/10'
                          }`}
                        >
                          <CheckCircle className="w-3.5 h-3.5 mr-1" />
                          Approve
                        </Button>

                        {item.requestedLevel === 'DOWNLOAD' && (
                          <Button
                            size="sm"
                            variant={isItemViewDowngraded ? 'default' : 'outline'}
                            onClick={() => handleItemDecision(item.id, 'APPROVED_AS_VIEW')}
                            className={`h-8 px-2.5 text-xs font-semibold ${
                              isItemViewDowngraded
                                ? 'bg-amber-600 hover:bg-amber-700 text-white'
                                : 'text-amber-600 hover:bg-amber-500/10'
                            }`}
                            title="Downgrade DOWNLOAD request to VIEW-only with watermark"
                          >
                            <Eye className="w-3.5 h-3.5 mr-1" />
                            VIEW-Only
                          </Button>
                        )}

                        <Button
                          size="sm"
                          variant={isItemDenied ? 'default' : 'outline'}
                          onClick={() => handleItemDecision(item.id, 'DENIED')}
                          className={`h-8 px-2.5 text-xs font-semibold ${
                            isItemDenied
                              ? 'bg-red-600 hover:bg-red-700 text-white'
                              : 'text-red-600 hover:bg-red-500/10'
                          }`}
                        >
                          <XCircle className="w-3.5 h-3.5 mr-1" />
                          Deny
                        </Button>
                      </div>
                    </div>

                    {/* Per-item comment/reason input */}
                    <div className="mt-2.5 pt-2 border-t border-border/40">
                      <Input
                        placeholder="Item decision rationale / conditions (e.g., 'View-only permitted due to ongoing FSL sealed probe')..."
                        value={decision.reason}
                        onChange={(e) => handleItemReasonChange(item.id, e.target.value)}
                        className="h-7 text-xs bg-background/80"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section 4: Overall Comments */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-muted-foreground">
              Supervisor Endorsement &amp; Audit Comments
            </label>
            <Textarea
              placeholder="Enter overall supervisory verdict notes for the immutable ledger..."
              value={supervisorComment}
              onChange={(e) => setSupervisorComment(e.target.value)}
              className="text-xs min-h-[70px] resize-none"
            />
          </div>
        </div>

        <DialogFooter className="p-4 border-t bg-muted/30 flex flex-wrap items-center justify-between gap-3 sm:justify-between">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <FileCheck className="w-4 h-4 text-emerald-500" />
            <span>Cryptographic MFA sign-off required</span>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleSubmit}
              disabled={isSubmitting}
              className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold px-4"
            >
              {isSubmitting ? 'Recording Decision...' : 'Commit Approval Decisions'}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
