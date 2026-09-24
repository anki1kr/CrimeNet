// @ts-nocheck
'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  Clock,
  Search,
  Eye,
  ChevronDown,
  ChevronUp,
  FileQuestion,
  ZoomIn,
  ShieldAlert
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  TimelineGap,
  TimelineEvent,
  formatTimelineIST,
  formatTimelineDateIST,
  formatTimelineTimeIST
} from '../types';

export interface TimelineGapMarkerProps {
  gap: TimelineGap;
  onZoomToGap?: (gap: TimelineGap) => void;
  onInvestigate?: (gap: TimelineGap) => void;
  className?: string;
  variant?: 'inline' | 'track' | 'card';
}

/** Formats millisecond duration into human-readable investigative gap string */
export function formatGapDuration(ms: number): string {
  const totalMinutes = Math.floor(ms / (60 * 1000));
  const days = Math.floor(totalMinutes / (24 * 60));
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
  const minutes = totalMinutes % 60;

  const parts: string[] = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0 || parts.length === 0) parts.push(`${minutes}m`);

  return parts.join(' ');
}

/**
 * Automatically analyzes an array of chronological events and extracts gaps
 * where the interval between consecutive events exceeds thresholdHours.
 */
export function detectTimelineGaps(
  events: TimelineEvent[],
  thresholdHours: number = 8
): TimelineGap[] {
  if (!events || events.length < 2) return [];

  // Sort events chronologically
  const sorted = [...events]
    .map((e) => ({ ...e, _time: new Date(e.timestamp).getTime() }))
    .filter((e) => !isNaN(e._time))
    .sort((a, b) => a._time - b._time);

  const thresholdMs = thresholdHours * 60 * 60 * 1000;
  const gaps: TimelineGap[] = [];

  for (let i = 0; i < sorted.length - 1; i++) {
    const current = sorted[i];
    const next = sorted[i + 1];

    const currentEnd = current.endTimestamp
      ? new Date(current.endTimestamp).getTime()
      : current._time;
    const nextStart = next._time;

    const diff = nextStart - currentEnd;
    if (diff >= thresholdMs) {
      let severity: 'critical' | 'warning' | 'info' = 'info';
      if (diff >= 24 * 60 * 60 * 1000) {
        severity = 'critical';
      } else if (diff >= 12 * 60 * 60 * 1000) {
        severity = 'warning';
      }

      let reason = 'Unaccounted timeline interval';
      if (current.type === 'call' && next.type === 'call') {
        reason = 'Suspect CDR Inactivity / SIM Power Off Window';
      } else if (current.type === 'location' && next.type === 'location') {
        reason = 'Suspect Movement Blind Spot / Lost Cell Coverage';
      } else if (current.type === 'transaction' && next.type === 'transaction') {
        reason = 'Banking Activity Stagnation Window';
      }

      gaps.push({
        id: `gap-${current.id}-${next.id}`,
        from: new Date(currentEnd),
        to: new Date(nextStart),
        durationMs: diff,
        label: `Missing Coverage: ${formatGapDuration(diff)}`,
        reason,
        eventType: current.type,
        detected: true,
        severity
      });
    }
  }

  return gaps;
}

export function TimelineGapMarker({
  gap,
  onZoomToGap,
  onInvestigate,
  className = '',
  variant = 'card'
}: TimelineGapMarkerProps) {
  const [expanded, setExpanded] = useState(false);

  const handleZoom = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onZoomToGap) {
      onZoomToGap(gap);
    } else if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('crimenet:timeline-brush', {
          detail: { range: [gap.from, gap.to] }
        })
      );
    }
  };

  const handleInvestigate = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onInvestigate) {
      onInvestigate(gap);
    } else if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('crimenet:investigate-gap', {
          detail: { gap }
        })
      );
    }
  };

  const severityColors = {
    critical: {
      border: 'border-rose-500/40',
      bg: 'bg-rose-500/10 dark:bg-rose-950/20',
      text: 'text-rose-600 dark:text-rose-400',
      badge: 'destructive' as const
    },
    warning: {
      border: 'border-amber-500/40',
      bg: 'bg-amber-500/10 dark:bg-amber-950/20',
      text: 'text-amber-600 dark:text-amber-400',
      badge: 'secondary' as const
    },
    info: {
      border: 'border-blue-500/30',
      bg: 'bg-blue-500/5 dark:bg-blue-950/20',
      text: 'text-blue-600 dark:text-blue-400',
      badge: 'outline' as const
    }
  }[gap.severity || 'warning'];

  // Track rendering: used inside the timeline swimlanes or time axis
  if (variant === 'track') {
    return (
      <div
        className={`group relative h-6 rounded border border-dashed flex items-center justify-center cursor-pointer transition-all hover:scale-[1.02] ${severityColors.border} ${severityColors.bg} ${className}`}
        style={{
          backgroundImage:
            'repeating-linear-gradient(45deg, transparent, transparent 4px, rgba(239, 68, 68, 0.08) 4px, rgba(239, 68, 68, 0.08) 8px)'
        }}
        onClick={handleZoom}
        title={`${gap.label} (${formatTimelineIST(gap.from)} to ${formatTimelineIST(gap.to)})`}
      >
        <div className="flex items-center gap-1 text-[10px] font-mono font-medium px-1.5 truncate">
          <AlertTriangle className={`w-3 h-3 shrink-0 ${severityColors.text}`} />
          <span className={`${severityColors.text} truncate`}>{formatGapDuration(gap.durationMs)} GAP</span>
        </div>
      </div>
    );
  }

  // Inline small badge
  if (variant === 'inline') {
    return (
      <button
        onClick={handleZoom}
        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xs font-mono border border-dashed hover:opacity-80 transition-opacity ${severityColors.border} ${severityColors.bg} ${severityColors.text} ${className}`}
      >
        <AlertTriangle className="w-3 h-3" />
        <span>GAP {formatGapDuration(gap.durationMs)}</span>
      </button>
    );
  }

  // Detailed Card mode
  return (
    <Card
      className={`border border-dashed transition-all ${severityColors.border} ${severityColors.bg} ${className}`}
    >
      <CardContent className="p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className={`p-1.5 rounded-full bg-background border ${severityColors.border}`}>
              <AlertTriangle className={`w-4 h-4 ${severityColors.text}`} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-foreground">
                  {gap.label || 'Timeline Gap Detected'}
                </span>
                <Badge variant={severityColors.badge} className="text-[10px] font-mono px-1 py-0 uppercase">
                  {gap.severity}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                {gap.reason || 'Missing investigative data coverage'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              className="h-7 text-xs gap-1 font-mono"
              onClick={handleZoom}
              title="Zoom timeline to this gap"
            >
              <ZoomIn className="w-3.5 h-3.5" />
              <span>Zoom</span>
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </Button>
          </div>
        </div>

        {/* Time Span */}
        <div className="flex items-center justify-between text-xs text-muted-foreground mt-2 pt-2 border-t font-mono bg-background/50 p-2 rounded">
          <div className="flex flex-col">
            <span className="text-[10px] text-muted-foreground/70 uppercase">Gap Start</span>
            <span className="text-foreground font-medium">{formatTimelineIST(gap.from)}</span>
          </div>
          <div className="text-center px-2">
            <span className="text-[10px] text-muted-foreground block">Duration</span>
            <span className={`font-bold ${severityColors.text}`}>
              {formatGapDuration(gap.durationMs)}
            </span>
          </div>
          <div className="flex flex-col text-right">
            <span className="text-[10px] text-muted-foreground/70 uppercase">Gap End</span>
            <span className="text-foreground font-medium">{formatTimelineIST(gap.to)}</span>
          </div>
        </div>

        {/* Expanded Investigative Recommendations */}
        {expanded && (
          <div className="mt-2.5 pt-2 border-t space-y-2 text-xs">
            <div className="rounded bg-background/80 p-2.5 border space-y-1">
              <span className="font-semibold text-foreground flex items-center gap-1.5">
                <FileQuestion className="w-3.5 h-3.5 text-primary" />
                Investigative Follow-Up Actions:
              </span>
              <ul className="list-disc list-inside space-y-0.5 text-muted-foreground text-[11px] pl-1">
                <li>Request supplementary CDR dumps from secondary telecom circle.</li>
                <li>Cross-reference alternate IMEI / IMSI pairings during this window.</li>
                <li>Check physical CCTV footage along the last pinged sector corridor.</li>
                <li>Query companion device co-locations or associate contact nodes.</li>
              </ul>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-xs gap-1"
                onClick={handleInvestigate}
              >
                <Search className="w-3.5 h-3.5" />
                Flag for Subpoena / Warrant
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/**
 * Summary badge & drawer trigger showing count of detected gaps across the case
 */
export function TimelineGapSummaryBar({
  gaps,
  onSelectGap
}: {
  gaps: TimelineGap[];
  onSelectGap?: (gap: TimelineGap) => void;
}) {
  if (!gaps || gaps.length === 0) return null;

  const criticalCount = gaps.filter((g) => g.severity === 'critical').length;
  const warningCount = gaps.filter((g) => g.severity === 'warning').length;

  return (
    <div className="flex items-center justify-between p-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs">
      <div className="flex items-center gap-2">
        <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
        <span className="font-semibold text-amber-900 dark:text-amber-200">
          {gaps.length} Timeline Gaps Detected
        </span>
        <div className="flex gap-1.5 ml-1">
          {criticalCount > 0 && (
            <Badge variant="destructive" className="text-[10px] px-1.5 py-0 font-mono">
              {criticalCount} Critical
            </Badge>
          )}
          {warningCount > 0 && (
            <Badge variant="secondary" className="text-[10px] px-1.5 py-0 font-mono">
              {warningCount} Warning
            </Badge>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        <span className="text-[11px] text-muted-foreground hidden sm:inline">
          Earliest Gap: {formatTimelineDateIST(gaps[0].from)}
        </span>
      </div>
    </div>
  );
}
