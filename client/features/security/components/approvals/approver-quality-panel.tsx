"use client";

import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Timer,
  CheckCircle,
  Eye,
  XCircle,
  TrendingUp,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  Award,
} from 'lucide-react';
import type { ApproverQualityMetrics } from './types';

interface ApproverQualityPanelProps {
  metrics: ApproverQualityMetrics;
  className?: string;
}

/** A dash stands for a number the server does not provide. */
const show = (value: number | null, unit = '') => (value === null ? '—' : `${value}${unit}`);

export function ApproverQualityPanel({
  metrics,
  className = '',
}: ApproverQualityPanelProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <Card className={`border-primary/20 bg-gradient-to-br from-card via-card to-primary/5 ${className}`}>
      <CardHeader className="py-3 px-4 flex flex-row items-center justify-between space-y-0">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 rounded-md bg-primary/10 text-primary">
            <Award className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <CardTitle className="text-sm font-semibold tracking-tight">
                Approver Quality &amp; Self-Review
              </CardTitle>
              <Badge variant="outline" className="text-[10px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20">
                Tier 1 Vigilance
              </Badge>
            </div>
            <CardDescription className="text-xs">
              Personal decision latency and calibration metrics. Decisions this month: {show(metrics.totalReviewedThisMonth)}
            </CardDescription>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-4 text-xs font-mono">
            <div>
              <span className="text-muted-foreground">Avg Latency: </span>
              <span className="font-bold text-foreground">{show(metrics.avgLatencyMinutes, 'm')}</span>
            </div>
            <div>
              <span className="text-muted-foreground">SLA Adherence: </span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                {show(metrics.slaAdherenceRate, '%')}
              </span>
            </div>
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsExpanded(!isExpanded)}
            className="h-8 px-2 text-xs text-muted-foreground hover:text-foreground"
          >
            {isExpanded ? (
              <>
                Less <ChevronUp className="w-3.5 h-3.5 ml-1" />
              </>
            ) : (
              <>
                Detailed Breakdown <ChevronDown className="w-3.5 h-3.5 ml-1" />
              </>
            )}
          </Button>
        </div>
      </CardHeader>

      {isExpanded && (
        <CardContent className="pt-2 pb-4 px-4 border-t space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="p-3 rounded-lg border bg-background/50 space-y-1">
              <div className="flex items-center justify-between text-muted-foreground">
                <span className="text-xs">Avg Latency</span>
                <Timer className="w-3.5 h-3.5 text-primary" />
              </div>
              <div className="text-xl font-bold font-mono">{show(metrics.avgLatencyMinutes, ' min')}</div>
              <p className="text-[11px] text-muted-foreground">
                Routine target: {show(metrics.targetSlaMinutesRoutine, 'm')}
              </p>
            </div>

            <div className="p-3 rounded-lg border bg-background/50 space-y-1">
              <div className="flex items-center justify-between text-muted-foreground">
                <span className="text-xs">Urgent Response</span>
                <TrendingUp className="w-3.5 h-3.5 text-amber-500" />
              </div>
              <div className="text-xl font-bold font-mono text-amber-600 dark:text-amber-400">
                {show(metrics.avgResponseUrgentMinutes, ' min')}
              </div>
              <p className="text-[11px] text-muted-foreground">
                Urgent target: {show(metrics.targetSlaMinutesUrgent, 'm')}
              </p>
            </div>

            <div className="p-3 rounded-lg border bg-background/50 space-y-1">
              <div className="flex items-center justify-between text-muted-foreground">
                <span className="text-xs">SLA Compliance</span>
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              </div>
              <div className="text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400">
                {show(metrics.slaAdherenceRate, '%')}
              </div>
              <p className="text-[11px] text-muted-foreground">
                Share decided within SLA
              </p>
            </div>

            <div className="p-3 rounded-lg border bg-background/50 space-y-1">
              <div className="flex items-center justify-between text-muted-foreground">
                <span className="text-xs">Dual Concurrence</span>
                <CheckCircle className="w-3.5 h-3.5 text-blue-500" />
              </div>
              <div className="text-xl font-bold font-mono text-blue-600 dark:text-blue-400">
                {show(metrics.twoApproverAgreedRate, '%')}
              </div>
              <p className="text-[11px] text-muted-foreground">
                Agreement with co-approvers
              </p>
            </div>
          </div>

          <div className="p-3 rounded-lg border bg-background/50 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-foreground">Decision Distribution &amp; Scrutiny Rate</span>
              <span className="text-muted-foreground font-mono">
                Total decisions: {show(metrics.totalReviewedThisMonth)}
              </span>
            </div>

            <div className="h-3 w-full bg-secondary rounded-full overflow-hidden flex">
              <div
                style={{ width: `${metrics.approvalRate ?? 0}%` }}
                className="bg-emerald-500 hover:opacity-90 transition-all"
                title={`Approved: ${show(metrics.approvalRate, '%')}`}
              />
              <div
                style={{ width: `${metrics.viewDowngradeRate ?? 0}%` }}
                className="bg-amber-500 hover:opacity-90 transition-all"
                title={`Downgraded to VIEW: ${show(metrics.viewDowngradeRate, '%')}`}
              />
              <div
                style={{ width: `${metrics.denyRate ?? 0}%` }}
                className="bg-red-500 hover:opacity-90 transition-all"
                title={`Denied: ${show(metrics.denyRate, '%')}`}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                <span className="text-muted-foreground">Approved:</span>
                <span className="font-semibold">{show(metrics.approvalRate, '%')}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                <span className="text-muted-foreground">Downgraded to VIEW-only:</span>
                <span className="font-semibold">{show(metrics.viewDowngradeRate, '%')}</span>
                <Badge variant="outline" className="text-[9px] px-1 py-0 h-4">
                  Need-to-Know Protection
                </Badge>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
                <span className="text-muted-foreground">Denied:</span>
                <span className="font-semibold">{show(metrics.denyRate, '%')}</span>
              </div>
            </div>
          </div>
        </CardContent>
      )}
    </Card>
  );
}
