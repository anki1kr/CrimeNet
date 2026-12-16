"use client";

import React, { useState, useMemo, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Calendar,
  Search,
  RotateCcw,
  AlertTriangle,
  Layers,
  X
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  TimelineEvent,
  TimelineEventType,
  TimelineZoomLevel,
  formatTimelineDateIST
} from '../types';
import { TimelineSwimlanes } from './timeline-swimlanes';
import { TimelineEventCard } from './timeline-event-card';
import { detectTimelineGaps, TimelineGapSummaryBar } from './timeline-gap-marker';
import { TimelineExport } from './timeline-export';

export interface UnifiedTimelineProps {
  caseId?: string;
  events?: TimelineEvent[];
  onBrushRangeChange?: (range: [Date, Date] | null) => void;
  onEventSelect?: (event: TimelineEvent | null) => void;
  initialZoom?: TimelineZoomLevel;
  className?: string;
  isLoading?: boolean;
}

const ALL_TYPES: TimelineEventType[] = [
  'call',
  'transaction',
  'evidence_upload',
  'note',
  'decision',
  'location'
];

export function UnifiedTimeline({
  caseId,
  events: propEvents,
  onBrushRangeChange,
  onEventSelect,
  initialZoom = 'day',
  className = '',
  isLoading: propLoading
}: UnifiedTimelineProps) {
  // Query case timeline if propEvents not provided
  const { data: queryData, isLoading: queryLoading, isError } = useQuery<TimelineEvent[]>({
    queryKey: ['case-timeline', caseId],
    queryFn: async (): Promise<TimelineEvent[]> => {
      const res = await fetch(`/api/cases/${caseId}/timeline`);
      if (!res.ok) throw new Error('The timeline could not be loaded.');
      const events = (await res.json())?.data?.events;
      if (!Array.isArray(events)) throw new Error('The timeline could not be loaded.');
      return events as TimelineEvent[];
    },
    enabled: Boolean(!propEvents && caseId)
  });

  const rawEvents = React.useMemo<TimelineEvent[]>(() => propEvents || queryData || [], [propEvents, queryData]);
  const isLoading = propLoading || queryLoading;

  const [zoom, setZoom] = useState<TimelineZoomLevel>(initialZoom);
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleTypes, setVisibleTypes] = useState<TimelineEventType[]>(ALL_TYPES);
  const [selectedEvent, setSelectedEvent] = useState<TimelineEvent | null>(null);
  const [showGaps, setShowGaps] = useState(true);
  const [brushRange, setBrushRange] = useState<[Date, Date] | null>(null);

  // Compute total timeline boundaries
  const { minDate, maxDate } = useMemo(() => {
    if (rawEvents.length === 0) {
      const now = new Date();
      return { minDate: new Date(now.getTime() - 7 * 86400000), maxDate: now };
    }
    let min = Infinity;
    let max = -Infinity;
    rawEvents.forEach((ev) => {
      const t = new Date(ev.timestamp).getTime();
      if (!isNaN(t)) {
        if (t < min) min = t;
        if (t > max) max = t;
      }
    });
    if (!isFinite(min) || !isFinite(max) || min >= max) {
      const now = new Date();
      return { minDate: new Date(now.getTime() - 86400000), maxDate: now };
    }
    const pad = Math.max((max - min) * 0.03, 3600000);
    return { minDate: new Date(min - pad), maxDate: new Date(max + pad) };
  }, [rawEvents]);

  const activeRange: [Date, Date] = useMemo(() => {
    return brushRange || [minDate, maxDate];
  }, [brushRange, minDate, maxDate]);

  // Filter events by search text and visible types
  const filteredEvents = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return rawEvents.filter((ev) => {
      if (!visibleTypes.includes(ev.type)) return false;
      if (!q) return true;
      return (
        ev.title?.toLowerCase().includes(q) ||
        ev.summary?.toLowerCase().includes(q) ||
        ev.entities?.some((ent) => ent.name.toLowerCase().includes(q))
      );
    });
  }, [rawEvents, visibleTypes, searchQuery]);

  // Detected Gaps
  const gaps = useMemo(() => {
    if (!showGaps) return [];
    const thresholdHours = zoom === 'minute' ? 1 : zoom === 'hour' ? 4 : 12;
    return detectTimelineGaps(filteredEvents, thresholdHours);
  }, [filteredEvents, zoom, showGaps]);

  // Brush to Filter - Emit events and notify parent
  const handleUpdateBrush = useCallback(
    (newRange: [Date, Date] | null) => {
      setBrushRange(newRange);
      if (onBrushRangeChange) onBrushRangeChange(newRange);

      if (typeof window !== 'undefined') {
        const detail = {
          caseId,
          range: newRange,
          from: newRange ? newRange[0].toISOString() : null,
          to: newRange ? newRange[1].toISOString() : null
        };
        window.dispatchEvent(new CustomEvent('crimenet:timeline-brush', { detail }));
        window.dispatchEvent(new CustomEvent('crimenet:filter-time-range', { detail }));
      }
    },
    [caseId, onBrushRangeChange]
  );

  const handleSelectEvent = (event: TimelineEvent | null) => {
    setSelectedEvent(event);
    if (onEventSelect) onEventSelect(event);
  };

  const handleToggleType = (type: TimelineEventType) => {
    setVisibleTypes((prev) =>
      prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type]
    );
  };

  const handlePresetWindow = (hours: number) => {
    const end = maxDate;
    const start = new Date(end.getTime() - hours * 3600000);
    handleUpdateBrush([start, end]);
  };

  return (
    <div className={`flex flex-col h-full space-y-3 p-1 ${className}`}>
      {/* Top Toolbar */}
      <div className="flex items-center justify-between gap-3 flex-wrap bg-card p-3 rounded-lg border shadow-sm">
        <div className="flex items-center gap-2">
          <Layers className="w-5 h-5 text-primary" />
          <h3 className="text-sm font-semibold text-foreground">Multi-Source Timeline</h3>
          <Badge variant="secondary" className="font-mono text-xs">
            {filteredEvents.length} / {rawEvents.length} Events
          </Badge>
          {caseId && (
            <Badge variant="outline" className="font-mono text-[11px] hidden sm:inline-flex">
              Case: {caseId}
            </Badge>
          )}
        </div>

        {/* Search Input */}
        <div className="flex-1 max-w-xs relative min-w-[160px]">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search events, persons, IMEI..."
            className="h-8 pl-8 text-xs"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        {/* Zoom & Action Controls */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <div className="flex items-center border rounded-md p-0.5 bg-muted/30">
            {(['day', 'hour', 'minute'] as TimelineZoomLevel[]).map((lvl) => (
              <Button
                key={lvl}
                variant={zoom === lvl ? 'secondary' : 'ghost'}
                size="sm"
                className={`h-7 px-2.5 text-xs capitalize ${
                  zoom === lvl ? 'font-semibold shadow-xs' : 'text-muted-foreground'
                }`}
                onClick={() => setZoom(lvl)}
              >
                {lvl}
              </Button>
            ))}
          </div>

          <Button
            variant={showGaps ? 'secondary' : 'outline'}
            size="sm"
            className="h-7 text-xs gap-1"
            onClick={() => setShowGaps(!showGaps)}
            title="Toggle missing time range gap markers"
          >
            <AlertTriangle className={`w-3.5 h-3.5 ${showGaps ? 'text-amber-500' : ''}`} />
            <span className="hidden md:inline">Gaps</span>
            {gaps.length > 0 && (
              <Badge variant="secondary" className="text-[10px] px-1 py-0 h-4">
                {gaps.length}
              </Badge>
            )}
          </Button>

          {brushRange && (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 text-xs gap-1 text-primary hover:text-primary"
              onClick={() => handleUpdateBrush(null)}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </Button>
          )}

          <TimelineExport caseId={caseId} />
        </div>
      </div>

      {/* Brush Scrubber / Mini-Map Controller */}
      <div className="bg-card p-2.5 rounded-lg border shadow-sm space-y-1.5">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <span className="font-semibold uppercase tracking-wider text-[11px] text-foreground">
              Time Filter Brush
            </span>
            <span className="font-mono text-[11px]">
              {formatTimelineDateIST(activeRange[0])} — {formatTimelineDateIST(activeRange[1])}
            </span>
          </div>

          <div className="flex items-center gap-1">
            <span className="text-[10px] text-muted-foreground mr-1 hidden sm:inline">Presets:</span>
            <Button variant="ghost" size="sm" className="h-6 text-[11px] px-1.5" onClick={() => handlePresetWindow(24)}>
              24h
            </Button>
            <Button variant="ghost" size="sm" className="h-6 text-[11px] px-1.5" onClick={() => handlePresetWindow(72)}>
              3d
            </Button>
            <Button variant="ghost" size="sm" className="h-6 text-[11px] px-1.5" onClick={() => handlePresetWindow(168)}>
              7d
            </Button>
            <Button variant="ghost" size="sm" className="h-6 text-[11px] px-1.5" onClick={() => handleUpdateBrush(null)}>
              All
            </Button>
          </div>
        </div>

        {/* Brush Track */}
        <div className="relative h-6 bg-muted/30 rounded border flex items-center px-1">
          <div className="absolute inset-0 flex items-end px-2 py-0.5 gap-0.5 opacity-25 pointer-events-none">
            {Array.from({ length: 32 }).map((_, i) => (
              <div
                key={i}
                className="flex-1 bg-primary rounded-t"
                style={{ height: `${20 + ((i * 23) % 80)}%` }}
              />
            ))}
          </div>

          <input
            type="range"
            min={minDate.getTime()}
            max={maxDate.getTime()}
            value={activeRange[0].getTime()}
            onChange={(e) => {
              const val = Number(e.target.value);
              if (val < activeRange[1].getTime() - 60000) {
                handleUpdateBrush([new Date(val), activeRange[1]]);
              }
            }}
            className="w-full accent-primary cursor-ew-resize opacity-80 z-10"
            title="Scrub time brush"
          />
        </div>
      </div>

      {showGaps && gaps.length > 0 && (
        <TimelineGapSummaryBar gaps={gaps} onSelectGap={(gap) => handleUpdateBrush([gap.from, gap.to])} />
      )}

      {/* Main Body */}
      <div className="flex-1 flex gap-3 min-h-[360px] overflow-hidden">
        <div className="flex-1 overflow-auto">
          {isError ? (
            <div role="alert" className="flex h-64 items-center justify-center rounded-lg border border-destructive/40 p-6 text-sm">
              The timeline could not be loaded.
            </div>
          ) : rawEvents.length === 0 && !isLoading ? (
            <div className="flex flex-col items-center justify-center h-64 border rounded-lg border-dashed text-center p-6 text-muted-foreground bg-muted/10">
              <Calendar className="w-10 h-10 text-muted-foreground/40 mb-2" />
              <p className="font-semibold text-sm text-foreground">No Timeline Events Recorded</p>
              <p className="text-xs text-muted-foreground mt-1 max-w-sm">
                Case timeline events populate automatically from ingested CDR records, banking statements, and field notes.
              </p>
            </div>
          ) : (
            <TimelineSwimlanes
              events={filteredEvents}
              activeRange={activeRange}
              selectedEventId={selectedEvent?.id}
              onSelectEvent={handleSelectEvent}
              zoom={zoom}
              visibleTypes={visibleTypes}
              onToggleType={handleToggleType}
              gaps={gaps}
              onGapClick={(gap) => handleUpdateBrush([gap.from, gap.to])}
            />
          )}
        </div>

        {selectedEvent && (
          <div className="w-80 lg:w-96 shrink-0 overflow-y-auto">
            <TimelineEventCard
              event={selectedEvent}
              onClose={() => handleSelectEvent(null)}
              onFilterWindow={(ev) => {
                const t = new Date(ev.timestamp).getTime();
                handleUpdateBrush([new Date(t - 1800000), new Date(t + 1800000)]);
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}

export default UnifiedTimeline;