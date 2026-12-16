"use client";

import React from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  User,
  FileText,
  Eye,
  CheckCircle2,
  ChevronRight,
} from 'lucide-react';
import type { AccessRequestData } from './types';
import { SlaCountdown } from './sla-countdown';
import { TwoApproverStepper } from './two-approver-stepper';
import { caseLabel, formatBytes, humanize, isOpen, shortId } from './format';

interface RequestCardProps {
  request: AccessRequestData;
  /** A decision is being sent. */
  busy: boolean;
  onInspect: (request: AccessRequestData) => void;
  onQuickApprove: (request: AccessRequestData) => void;
  onQuickViewOnly: (request: AccessRequestData) => void;
}

export function RequestCard({
  request,
  busy,
  onInspect,
  onQuickApprove,
  onQuickViewOnly,
}: RequestCardProps) {
  const isUrgent = request.urgency === 'URGENT';
  const cannotDecide = busy || !request.items.some(isOpen);

  return (
    <Card
      className={`border transition-all hover:shadow-sm ${
        isUrgent
          ? 'border-red-500/40 bg-gradient-to-r from-red-500/[0.04] via-transparent to-transparent'
          : 'border-border'
      }`}
    >
      <CardHeader className="p-4 sm:p-5 pb-3">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant={isUrgent ? 'destructive' : 'secondary'}
                className="text-xs font-semibold"
              >
                {request.urgency}
              </Badge>
              <span className="font-mono text-xs text-muted-foreground">
                #{shortId(request.id)}
              </span>
              <Badge variant="outline" className="text-[10px] font-mono">
                {humanize(request.purposeCode)}
              </Badge>
              {request.requiresTwoApprovers && (
                <Badge variant="outline" className="text-[10px] bg-primary/5 text-primary border-primary/20">
                  Two-approver policy
                </Badge>
              )}
            </div>

            <div className="text-xs font-medium text-foreground flex items-center gap-1.5 pt-0.5">
              <User className="w-3.5 h-3.5 text-muted-foreground" />
              <span className="font-semibold">{request.requester.name}</span>
              {request.requester.role && (
                <span className="text-muted-foreground font-mono">({humanize(request.requester.role)})</span>
              )}
              {request.requester.stationName && (
                <span className="text-muted-foreground">• {request.requester.stationName}</span>
              )}
            </div>
          </div>

          <div className="shrink-0 flex sm:flex-col items-end gap-1.5">
            <SlaCountdown
              slaDueAt={request.slaDueAt}
              urgency={request.urgency}
            />
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-4 sm:p-5 pt-0 space-y-4 text-xs">
        {/* Linked Case Justification */}
        <div className="p-3 bg-muted/30 rounded-lg border border-border/60 space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-muted-foreground">
              Linked Justification Case:
            </span>
            <span className="font-mono text-primary font-medium">
              <span>{request.linkedCase.firNumber}</span>
              <span> / {request.linkedCase.firYear}</span>
            </span>
          </div>
          <p className="text-foreground/90 font-medium">{request.linkedCase.offenseType}</p>
          <p className="text-muted-foreground italic text-[11px] pt-1 border-t border-border/40">
            &ldquo;{request.justification}&rdquo;
          </p>
        </div>

        {/* Items Preview */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[11px] text-muted-foreground font-medium">
            <span>Requested Evidence Exhibits ({request.items.length})</span>
            <span>Originating Case: {caseLabel(request.items[0]?.originatingCase ?? null)}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {request.items.map((item) => (
              <div
                key={item.id}
                className="p-2.5 rounded-lg border bg-background/60 flex items-center justify-between gap-2"
              >
                <div className="min-w-0 flex items-center gap-2">
                  <FileText className="w-3.5 h-3.5 text-primary shrink-0" />
                  <div className="truncate">
                    <div className="font-semibold truncate text-[11px] text-foreground">
                      {item.originalFileName}
                    </div>
                    <div className="text-[10px] text-muted-foreground">
                      {item.mimeType ?? '—'} • {formatBytes(item.sizeBytes)}
                    </div>
                  </div>
                </div>

                <Badge
                  variant="outline"
                  className={`text-[10px] shrink-0 ${
                    item.requestedLevel === 'DOWNLOAD'
                      ? 'bg-purple-500/10 text-purple-600 border-purple-500/20'
                      : 'bg-blue-500/10 text-blue-600 border-blue-500/20'
                  }`}
                >
                  {item.requestedLevel}
                </Badge>
              </div>
            ))}
          </div>
        </div>

        {/* Two-Approver Stepper */}
        <TwoApproverStepper
          decisions={request.decisions}
          requiresTwoApprovers={request.requiresTwoApprovers === true}
        />

        {/* Footer Actions */}
        <div className="pt-2 flex flex-wrap items-center justify-end gap-2 border-t border-border/60">
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => onQuickViewOnly(request)}
              disabled={cannotDecide}
              className="h-8 text-xs font-medium text-amber-600 hover:text-amber-700"
              title="Approve every open item as VIEW-only"
            >
              <Eye className="w-3.5 h-3.5 mr-1" />
              VIEW-Only
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => onQuickApprove(request)}
              disabled={cannotDecide}
              className="h-8 text-xs font-semibold text-emerald-600 hover:text-emerald-700 border-emerald-500/30"
            >
              <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
              Quick Approve
            </Button>

            <Button
              size="sm"
              onClick={() => onInspect(request)}
              className="h-8 text-xs font-semibold bg-primary hover:bg-primary/90 text-primary-foreground"
            >
              Inspect &amp; Decide
              <ChevronRight className="w-3.5 h-3.5 ml-1" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
