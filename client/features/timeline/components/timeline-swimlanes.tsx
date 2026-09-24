// @ts-nocheck
'use client';

import React, { useMemo, useRef } from 'react';
import {
  PhoneCall,
  CreditCard,
  FileText,
  StickyNote,
  Scale,
  MapPin,
  ChevronDown,
  Eye,
  EyeOff,
  Clock,
  Layers
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  TimelineEvent,
  TimelineEventType,
  TimelineGap,
  TimelineZoomLevel,
  TIMELINE_TYPE_CONFIG,
  formatTimelineIST,
  formatTimelineDateIST,
  formatTimelineTimeIST
} from '../types';
import { getTimelineTypeIcon } from './timeline-event-card';
import { TimelineGapMarker } from './timeline-gap-marker';

export interface TimelineSwimlanesProps {
  events: TimelineEvent[];
  activeRange: [Date, Date];
  selectedEventId?: string | null;
  onSelectEvent?: (event: TimelineEvent) => void;
  zoom?: TimelineZoomLevel;
  visibleTypes?: TimelineEventType[];
  onToggleType?: (type: TimelineEventType) => void;
  gaps?: TimelineGap[];
  onGapClick?: (gap: TimelineGap) => void;
  className?: string;
}

const ALL_EVENT_TYPES: TimelineEventType[] = [
  'call',
  'transaction',
  'evidence_upload',
  'note',
  'decision',
  'location'
];

/** Generate time ticks for the ruler based on visible range & zoom */
function generateTimeTicks(from: Date, to: Date, zoom: TimelineZoomLevel): Date[] {
  const fromMs = from.getTime();
  const toMs = to.getTime();
  const span = toMs - fromMs;
  if (span <= 0) return [from];

  const ticks: Date[] = [];
  const targetCount = zoom === 'minute' ? 8 : zoom === 'hour' ? 7 : 6;
  const step = span / targetCount;

  for (let i = 0; i <= targetCount; i++) {
    ticks.push(new Date(fromMs + i * step));
  }
  return ticks;
}

function formatTickLabel(date: Date, zoom: TimelineZoomLevel): string {
  if (zoom === 'minute') {
    return formatTimelineTimeIST(date);
  }
  if (zoom === 'hour') {
    return `${formatTimelineTimeIST(date)} (${formatTimelineDateIST(date).slice(0, 6)})`;
  }
  return formatTimelineDateIST(date);
}

export function TimelineSwimlanes({
  events = [],
  activeRange,
  selectedEventId,
  onSelectEvent,
  zoom = 'day',
  visibleTypes = ALL_EVENT_TYPES,
  onToggleType,
  gaps = [],
  onGapClick,
  className = ''
}: TimelineSwimlanesProps) {
  const [from, to] = activeRange;
  const fromMs = from.getTime();
  const toMs = to.getTime();
  const span = Math.max(toMs - fromMs, 1000);

  // Group events by type
  const eventsByType = useMemo(() => {
    const map = new Map<TimelineEventType, TimelineEvent[]>();
    ALL_EVENT_TYPES.forEach((t) => map.set(t, []));

    events.forEach((ev) => {
      const t = new Date(ev.timestamp).getTime();
      // Include events within or slightly buffering the active range
      if (t >= fromMs && t <= toMs) {
        const list = map.get(ev.type);
        if (list) list.push(ev);
      }
    });

    // Sort each lane chronologically
    map.forEach((list) => {
      list.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
    });

    return map;
  }, [events, fromMs, toMs]);

  // Generate ticks
  const ticks = useMemo(() => generateTimeTicks(from, to, zoom), [from, to, zoom]);

  // Filter gaps within active range
  const visibleGaps = useMemo(() => {
    return gaps.filter((g) => {
      const gStart = g.from.getTime();
      const gEnd = g.to.getTime();
      return gStart <= toMs && gEnd >= fromMs;
    });
  }, [gaps, fromMs, toMs]);

  return (
    <div className={`flex flex-col border rounded-lg bg-card overflow-hidden shadow-sm ${className}`}>
      {/* Time Axis Ruler Header */}
      <div className="flex border-b bg-muted/40 sticky top-0 z-20 select-none">
        {/* Left header column */}
        <div className="w-48 sm:w-56 shrink-0 p-2.5 border-r font-semibold text-xs text-muted-foreground flex items-center justify-between">
          <span className="flex items-center gap-1.5 uppercase tracking-wider text-[11px]">
            <Layers className="w-3.5 h-3.5" />
            Event Swimlanes
          </span>
          <Badge variant="outline" className="text-[10px] font-mono uppercase">
            {zoom} zoom
          </Badge>
        </div>

        {/* Right ruler ticks */}
        <div className="flex-1 relative h-9">
          {ticks.map((tick, idx) => {
            const pct = Math.max(0, Math.min(100, ((tick.getTime() - fromMs) / span) * 100));
            return (
              <div
                key={idx}
                className="absolute top-0 bottom-0 flex flex-col justify-end pb-1 border-l border-border/40 pointer-events-none transform -translate-x-1/2"
                style={{ left: `${pct}%` }}
              >
                <span className="text-[10px] font-mono text-muted-foreground px-1 whitespace-nowrap">
                  {formatTickLabel(tick, zoom)}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Swimlane Rows */}
      <div className="divide-y divide-border/60">
        {ALL_EVENT_TYPES.map((type) => {
          const isVisible = visibleTypes.includes(type);
          const laneEvents = eventsByType.get(type) || [];
          const cfg = TIMELINE_TYPE_CONFIG[type];

          if (!isVisible) {
            return (
              <div key={type} className="flex items-center bg-muted/10 opacity-60 px-3 py-1.5 text-xs">
                <span className="w-48 sm:w-56 shrink-0 flex items-center gap-2 text-muted-foreground">
                  {getTimelineTypeIcon(type, 'w-3.5 h-3.5')}
                  <span className="line-through">{cfg.label}</span>
                </span>
                {onToggleType && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 text-[11px] text-muted-foreground ml-auto"
                    onClick={() => onToggleType(type)}
                  >
                    <Eye className="w-3 h-3 mr-1" /> Show
                  </Button>
                )}
              </div>
            );
          }

          return (
            <div key={type} className="flex min-h-[64px] group hover:bg-muted/10 transition-colors">
              {/* Lane Info Label */}
              <div className="w-48 sm:w-56 shrink-0 p-3 border-r flex flex-col justify-between bg-card/60">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 truncate">
                    <div
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: cfg.color }}
                    />
                    <span className="text-xs font-medium text-foreground truncate" title={cfg.label}>
                      {cfg.label}
                    </span>
                  </div>
                  <Badge variant="secondary" className="text-[10px] font-mono px-1.5 py-0 h-4">
                    {laneEvents.length}
                  </Badge>
                </div>
                <div className="flex items-center justify-between mt-1 text-[11px] text-muted-foreground">
                  <span className="truncate text-[10px] text-muted-foreground/70">
                    {cfg.description.slice(0, 24)}...
                  </span>
                  {onToggleType && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-5 w-5 opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={() => onToggleType(type)}
                      title="Hide swimlane"
                    >
                      <EyeOff className="w-3 h-3 text-muted-foreground" />
                    </Button>
                  )}
                </div>
              </div>

              {/* Lane Track Canvas */}
              <div className="flex-1 relative overflow-hidden py-3">
                {/* Background gridlines matching ticks */}
                {ticks.map((tick, idx) => {
                  const pct = Math.max(0, Math.min(100, ((tick.getTime() - fromMs) / span) * 100));
                  return (
                    <div
                      key={idx}
                      className="absolute top-0 bottom-0 border-l border-border/20 pointer-events-none"
                      style={{ left: `${pct}%` }}
                    />
                  );
                })}

                {/* Gaps rendered on track for this type or global */}
                {visibleGaps
                  .filter((g) => !g.eventType || g.eventType === type)
                  .map((gap) => {
                    const gFrom = Math.max(gap.from.getTime(), fromMs);
                    const gTo = Math.min(gap.to.getTime(), toMs);
                    const leftPct = ((gFrom - fromMs) / span) * 100;
                    const widthPct = Math.max(((gTo - gFrom) / span) * 100, 1.5);

                    return (
                      <div
                        key={gap.id}
                        className="absolute top-1 bottom-1 z-0"
                        style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                      >
                        <TimelineGapMarker
                          gap={gap}
                          variant="track"
                          onZoomToGap={onGapClick}
                          className="h-full"
                        />
                      </div>
                    );
                  })}

                {/* Empty lane indicator */}
                {laneEvents.length === 0 && (
                  <div className="absolute inset-0 flex items-center justify-center text-xs text-muted-foreground/40 italic pointer-events-none font-mono text-[11px]">
                    No events in selected window
                  </div>
                )}

                {/* Event Nodes */}
                {laneEvents.map((ev) => {
                  const evTime = new Date(ev.timestamp).getTime();
                  const leftPct = Math.max(0, Math.min(100, ((evTime - fromMs) / span) * 100));
                  const isSelected = selectedEventId === ev.id;

                  return (
                    <div
                      key={ev.id}
                      className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 z-10 cursor-pointer transition-transform duration-150 hover:scale-125 ${
                        isSelected ? 'scale-125 z-20' : ''
                      }`}
                      style={{ left: `${leftPct}%` }}
                      onClick={() => onSelectEvent && onSelectEvent(ev)}
                    >
                      <div
                        className={`w-7 h-7 rounded-full flex items-center justify-center shadow-md border-2 transition-all ${
                          isSelected
                            ? 'ring-4 ring-primary/40 border-primary scale-110'
                            : 'border-background hover:ring-2 hover:ring-primary/20'
                        }`}
                        style={{ backgroundColor: cfg.color }}
                        title={`${ev.title}\n${formatTimelineIST(ev.timestamp)}`}
                      >
                        <div className="text-white">
                          {getTimelineTypeIcon(ev.type, 'w-3.5 h-3.5')}
                        </div>
                      </div>

                      {/* Mini Title Tooltip Indicator */}
                      <span className="hidden group-hover:block absolute bottom-full left-1/2 -translate-x-1/2 mb-1 px-1.5 py-0.5 rounded bg-popover text-popover-foreground text-[10px] font-medium shadow border whitespace-nowrap pointer-events-none z-30">
                        {ev.title}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
