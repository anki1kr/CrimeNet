'use client';

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { RotateCcw, Sparkles, Calendar } from 'lucide-react';
import { formatGraphDateIST } from '../../utils';
import { MOCK_TIMELINE_EDGES } from '../../inspector-mock-data';
import { TimeSliderControls } from './time-slider-controls';

export interface GraphTimelineEdge {
  id: string;
  occurredAt?: string | Date;
  type?: string;
  label?: string;
  source?: string;
  target?: string;
  [key: string]: any;
}

export interface TimeSliderProps {
  edges?: GraphTimelineEdge[];
  minDate?: Date | string;
  maxDate?: Date | string;
  selectedRange?: [Date, Date];
  onRangeChange?: (range: [Date, Date]) => void;
  onFilteredEdgesChange?: (filteredEdges: GraphTimelineEdge[]) => void;
  className?: string;
}

const HISTOGRAM_BINS = 32;
const SPEEDS = [1, 2, 5, 10];

export function TimeSlider({
  edges = MOCK_TIMELINE_EDGES,
  minDate: customMin,
  maxDate: customMax,
  selectedRange,
  onRangeChange,
  onFilteredEdgesChange,
  className = ''
}: TimeSliderProps) {
  // 1. Compute timeline boundaries
  const { minMs, maxMs } = useMemo(() => {
    let min = customMin ? new Date(customMin).getTime() : Infinity;
    let max = customMax ? new Date(customMax).getTime() : -Infinity;

    if ((!customMin || !customMax) && edges && edges.length > 0) {
      edges.forEach((e) => {
        if (!e.occurredAt) return;
        const t = new Date(e.occurredAt).getTime();
        if (!isNaN(t)) {
          if (!customMin && t < min) min = t;
          if (!customMax && t > max) max = t;
        }
      });
    }

    if (!isFinite(min) || !isFinite(max) || min >= max) {
      // eslint-disable-next-line react-hooks/purity
      const now = Date.now();
      return { minMs: now - 30 * 86400000, maxMs: now };
    }

    const buffer = Math.max((max - min) * 0.02, 3600000);
    return { minMs: min - buffer, maxMs: max + buffer };
  }, [edges, customMin, customMax]);

  const totalDuration = maxMs - minMs;

  // 2. Window range state [startMs, endMs]
  const [internalRange, setInternalRange] = useState<[number, number]>(() => {
    if (selectedRange) {
      return [selectedRange[0].getTime(), selectedRange[1].getTime()];
    }
    return [minMs, maxMs];
  });

  const range = selectedRange
    ? [selectedRange[0].getTime(), selectedRange[1].getTime()]
    : internalRange;

  const [startMs, endMs] = range;

  // 3. Playback State
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedIndex, setSpeedIndex] = useState(0);
  const [isLooping, setIsLooping] = useState(true);
  const [isCumulative, setIsCumulative] = useState(false);
  const playTimerRef = useRef<NodeJS.Timeout | null>(null);

  // 4. Update parent callback on range change
  const applyRange = useCallback(
    (newStart: number, newEnd: number) => {
      const clampedStart = Math.max(minMs, Math.min(newStart, maxMs));
      const clampedEnd = Math.max(clampedStart, Math.min(newEnd, maxMs));

      if (!selectedRange) {
        setInternalRange([clampedStart, clampedEnd]);
      }
      if (onRangeChange) {
        onRangeChange([new Date(clampedStart), new Date(clampedEnd)]);
      }
    },
    [minMs, maxMs, selectedRange, onRangeChange]
  );

  // 5. Filter edges whenever range changes
  const filteredEdges = useMemo(() => {
    return edges.filter((e) => {
      if (!e.occurredAt) return false;
      const t = new Date(e.occurredAt).getTime();
      return t >= startMs && t <= endMs;
    });
  }, [edges, startMs, endMs]);

  useEffect(() => {
    if (onFilteredEdgesChange) {
      onFilteredEdgesChange(filteredEdges);
    }
  }, [filteredEdges, onFilteredEdgesChange]);

  // 6. Histogram generation
  const { histogramBins, maxBinCount, peakBinIndex } = useMemo(() => {
    const bins = new Array(HISTOGRAM_BINS).fill(0);
    const binSize = totalDuration / HISTOGRAM_BINS;

    edges.forEach((e) => {
      if (!e.occurredAt) return;
      const t = new Date(e.occurredAt).getTime();
      if (t >= minMs && t <= maxMs) {
        const idx = Math.min(Math.floor((t - minMs) / binSize), HISTOGRAM_BINS - 1);
        bins[idx]++;
      }
    });

    let peak = 0;
    let peakIdx = 0;
    bins.forEach((count, i) => {
      if (count > peak) {
        peak = count;
        peakIdx = i;
      }
    });

    return {
      histogramBins: bins,
      maxBinCount: Math.max(peak, 1),
      peakBinIndex: peakIdx
    };
  }, [edges, minMs, maxMs, totalDuration]);

  // 7. Playback interval
  useEffect(() => {
    if (!isPlaying) {
      if (playTimerRef.current) clearInterval(playTimerRef.current);
      return;
    }

    const currentSpeed = SPEEDS[speedIndex];
    const stepDuration = Math.max(totalDuration / 100, 3600000);

    playTimerRef.current = setInterval(() => {
      const windowWidth = endMs - startMs;
      let nextEnd = endMs + stepDuration * currentSpeed;
      let nextStart = isCumulative ? minMs : nextEnd - windowWidth;

      if (nextEnd >= maxMs) {
        if (isLooping) {
          nextStart = minMs;
          nextEnd = isCumulative ? minMs + stepDuration : minMs + windowWidth;
        } else {
          setIsPlaying(false);
          nextEnd = maxMs;
          if (!isCumulative) nextStart = maxMs - windowWidth;
        }
      }

      applyRange(nextStart, nextEnd);
    }, 200);

    return () => {
      if (playTimerRef.current) clearInterval(playTimerRef.current);
    };
  }, [
    isPlaying,
    speedIndex,
    isLooping,
    isCumulative,
    startMs,
    endMs,
    minMs,
    maxMs,
    totalDuration,
    applyRange
  ]);

  // 8. Drag and scrub interactions
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeDrag, setActiveDrag] = useState<'start' | 'end' | 'pan' | null>(null);
  const dragAnchorRef = useRef<{ clientX: number; initialStart: number; initialEnd: number }>({
    clientX: 0,
    initialStart: 0,
    initialEnd: 0
  });

  const handlePointerDown = (
    e: React.PointerEvent,
    type: 'start' | 'end' | 'pan'
  ) => {
    e.stopPropagation();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    setActiveDrag(type);
    dragAnchorRef.current = {
      clientX: e.clientX,
      initialStart: startMs,
      initialEnd: endMs
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!activeDrag || !trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    const pixelWidth = rect.width;
    if (pixelWidth <= 0) return;

    const deltaX = e.clientX - dragAnchorRef.current.clientX;
    const deltaMs = (deltaX / pixelWidth) * totalDuration;

    if (activeDrag === 'start') {
      const newStart = Math.min(
        dragAnchorRef.current.initialStart + deltaMs,
        endMs - 1000
      );
      applyRange(newStart, endMs);
    } else if (activeDrag === 'end') {
      const newEnd = Math.max(
        dragAnchorRef.current.initialEnd + deltaMs,
        startMs + 1000
      );
      applyRange(startMs, newEnd);
    } else if (activeDrag === 'pan') {
      const windowWidth =
        dragAnchorRef.current.initialEnd - dragAnchorRef.current.initialStart;
      let newStart = dragAnchorRef.current.initialStart + deltaMs;
      let newEnd = newStart + windowWidth;

      if (newStart < minMs) {
        newStart = minMs;
        newEnd = minMs + windowWidth;
      } else if (newEnd > maxMs) {
        newEnd = maxMs;
        newStart = maxMs - windowWidth;
      }
      applyRange(newStart, newEnd);
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (activeDrag) {
      try {
        (e.target as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {
        // pointer capture released
      }
      setActiveDrag(null);
    }
  };

  const handleTrackClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    const clickRatio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const targetMs = minMs + clickRatio * totalDuration;

    const windowWidth = endMs - startMs;
    const halfWidth = windowWidth / 2;
    let newStart = targetMs - halfWidth;
    let newEnd = targetMs + halfWidth;

    if (newStart < minMs) {
      newStart = minMs;
      newEnd = Math.min(maxMs, minMs + windowWidth);
    } else if (newEnd > maxMs) {
      newEnd = maxMs;
      newStart = Math.max(minMs, maxMs - windowWidth);
    }
    applyRange(newStart, newEnd);
  };

  const leftPercent = Math.max(0, Math.min(100, ((startMs - minMs) / totalDuration) * 100));
  const rightPercent = Math.max(0, Math.min(100, ((endMs - minMs) / totalDuration) * 100));
  const widthPercent = Math.max(0.5, rightPercent - leftPercent);

  const jumpToPreset = (days: number | 'all' | 'peak') => {
    if (days === 'all') {
      applyRange(minMs, maxMs);
    } else if (days === 'peak') {
      const binSize = totalDuration / HISTOGRAM_BINS;
      const peakCenter = minMs + (peakBinIndex + 0.5) * binSize;
      const span = binSize * 3;
      applyRange(peakCenter - span / 2, peakCenter + span / 2);
    } else {
      const spanMs = days * 86400000;
      applyRange(maxMs - spanMs, maxMs);
    }
  };

  return (
    <div
      className={`flex flex-col gap-2 rounded-xl border bg-card p-3.5 shadow-sm text-card-foreground ${className}`}
      data-testid="graph-time-slider"
    >
      {/* Top Bar: Playback Controls & Timestamp Display */}
      <TimeSliderControls
        isPlaying={isPlaying}
        onTogglePlay={() => setIsPlaying(!isPlaying)}
        onStepBack={() => applyRange(startMs - (maxMs - minMs) * 0.05, endMs - (maxMs - minMs) * 0.05)}
        onStepForward={() => applyRange(startMs + (maxMs - minMs) * 0.05, endMs + (maxMs - minMs) * 0.05)}
        speed={SPEEDS[speedIndex]}
        onCycleSpeed={() => setSpeedIndex((prev) => (prev + 1) % SPEEDS.length)}
        isLooping={isLooping}
        onToggleLoop={() => setIsLooping(!isLooping)}
        isCumulative={isCumulative}
        onToggleCumulative={() => setIsCumulative(!isCumulative)}
        startMs={startMs}
        endMs={endMs}
        visibleEdgeCount={filteredEdges.length}
        totalEdgeCount={edges.length}
      />

      {/* Histogram & Dual Brush Track Container */}
      <div className="relative pt-1 pb-1">
        {/* Event Frequency Histogram Bars */}
        <div className="flex items-end gap-[2px] h-10 w-full px-1">
          {histogramBins.map((count, i) => {
            const binStart = minMs + (i / HISTOGRAM_BINS) * totalDuration;
            const binEnd = binStart + totalDuration / HISTOGRAM_BINS;
            const isInside = binStart <= endMs && binEnd >= startMs;
            const heightPercent = count > 0 ? Math.max(12, (count / maxBinCount) * 100) : 4;

            return (
              <div
                key={i}
                className="group relative flex-1 flex flex-col justify-end h-full"
                title={`${count} event${count !== 1 ? 's' : ''} around ${formatGraphDateIST(binStart)}`}
              >
                <div
                  style={{ height: `${heightPercent}%` }}
                  className={`w-full rounded-t-xs transition-colors duration-150 ${
                    count === 0
                      ? 'bg-muted/30'
                      : isInside
                      ? 'bg-primary/80 group-hover:bg-primary'
                      : 'bg-muted-foreground/25 group-hover:bg-muted-foreground/40'
                  }`}
                />
              </div>
            );
          })}
        </div>

        {/* Brush Track */}
        <div
          ref={trackRef}
          onClick={handleTrackClick}
          className="relative h-6 w-full cursor-pointer rounded-md bg-muted/40 border border-border/80 select-none overflow-visible"
        >
          {/* Active Window Span (Draggable for panning) */}
          <div
            style={{
              left: `${leftPercent}%`,
              width: `${widthPercent}%`
            }}
            onPointerDown={(e) => handlePointerDown(e, 'pan')}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            className={`absolute top-0 bottom-0 cursor-grab active:cursor-grabbing rounded-sm border-y-2 border-primary/70 bg-primary/20 backdrop-blur-xs transition-[background-color] ${
              activeDrag === 'pan' ? 'bg-primary/30 border-primary' : 'hover:bg-primary/25'
            }`}
            title="Drag to slide time window"
          >
            <div className="flex h-full w-full items-center justify-center gap-0.5 opacity-60">
              <div className="h-3 w-0.5 rounded-full bg-primary" />
              <div className="h-3 w-0.5 rounded-full bg-primary" />
              <div className="h-3 w-0.5 rounded-full bg-primary" />
            </div>
          </div>

          {/* Left Handle */}
          <div
            style={{ left: `${leftPercent}%` }}
            onPointerDown={(e) => handlePointerDown(e, 'start')}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 z-20 flex h-6 w-3 cursor-ew-resize items-center justify-center rounded-sm border border-ring bg-background shadow-md transition hover:scale-110 active:ring-2 active:ring-primary"
            title="Drag to adjust start time"
          >
            <div className="h-3 w-0.5 rounded-full bg-muted-foreground" />
          </div>

          {/* Right Handle */}
          <div
            style={{ left: `${rightPercent}%` }}
            onPointerDown={(e) => handlePointerDown(e, 'end')}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 z-20 flex h-6 w-3 cursor-ew-resize items-center justify-center rounded-sm border border-ring bg-background shadow-md transition hover:scale-110 active:ring-2 active:ring-primary"
            title="Drag to adjust end time"
          >
            <div className="h-3 w-0.5 rounded-full bg-muted-foreground" />
          </div>
        </div>

        {/* Timeline Bottom Ruler & Presets */}
        <div className="mt-2 flex flex-wrap items-center justify-between gap-1 text-[11px] text-muted-foreground">
          <div className="flex items-center gap-1 font-mono">
            <Calendar className="h-3 w-3 text-muted-foreground" />
            <span>{formatGraphDateIST(minMs)}</span>
            <span className="text-border">|</span>
            <span>{formatGraphDateIST(maxMs)}</span>
          </div>

          {/* Quick Presets */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => jumpToPreset('peak')}
              className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500/20 transition"
              title="Jump to time window with highest event activity"
            >
              <Sparkles className="h-2.5 w-2.5" />
              Peak Activity
            </button>
            <button
              type="button"
              onClick={() => jumpToPreset(1)}
              className="rounded px-1.5 py-0.5 text-[10px] hover:bg-muted transition"
            >
              24h
            </button>
            <button
              type="button"
              onClick={() => jumpToPreset(7)}
              className="rounded px-1.5 py-0.5 text-[10px] hover:bg-muted transition"
            >
              7d
            </button>
            <button
              type="button"
              onClick={() => jumpToPreset(30)}
              className="rounded px-1.5 py-0.5 text-[10px] hover:bg-muted transition"
            >
              30d
            </button>
            <button
              type="button"
              onClick={() => jumpToPreset('all')}
              className="flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-medium bg-muted hover:bg-muted/80 transition"
            >
              <RotateCcw className="h-2.5 w-2.5" />
              All
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
