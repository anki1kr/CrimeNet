'use client';

import React from 'react';
import {
  Play,
  Pause,
  Repeat,
  ChevronLeft,
  ChevronRight,
  Clock,
  Layers
} from 'lucide-react';
import { formatGraphIST } from '../../utils';

export interface TimeSliderControlsProps {
  isPlaying: boolean;
  onTogglePlay: () => void;
  onStepBack: () => void;
  onStepForward: () => void;
  speed: number;
  onCycleSpeed: () => void;
  isLooping: boolean;
  onToggleLoop: () => void;
  isCumulative: boolean;
  onToggleCumulative: () => void;
  startMs: number;
  endMs: number;
  visibleEdgeCount: number;
  totalEdgeCount: number;
}

export function TimeSliderControls({
  isPlaying,
  onTogglePlay,
  onStepBack,
  onStepForward,
  speed,
  onCycleSpeed,
  isLooping,
  onToggleLoop,
  isCumulative,
  onToggleCumulative,
  startMs,
  endMs,
  visibleEdgeCount,
  totalEdgeCount
}: TimeSliderControlsProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
      {/* Playback Controls */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onTogglePlay}
          className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          title={isPlaying ? 'Pause timeline playback' : 'Play timeline animation'}
        >
          {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 ml-0.5" />}
        </button>

        <button
          type="button"
          onClick={onStepBack}
          className="flex h-7 w-7 items-center justify-center rounded-md border bg-background hover:bg-muted text-muted-foreground transition"
          title="Step Back 5%"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={onStepForward}
          className="flex h-7 w-7 items-center justify-center rounded-md border bg-background hover:bg-muted text-muted-foreground transition"
          title="Step Forward 5%"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={onCycleSpeed}
          className="flex h-7 px-2 items-center justify-center rounded-md border bg-background hover:bg-muted font-mono font-medium text-[11px] text-muted-foreground transition"
          title="Playback Speed"
        >
          {speed}x
        </button>

        <button
          type="button"
          onClick={onToggleLoop}
          className={`flex h-7 w-7 items-center justify-center rounded-md border transition ${
            isLooping
              ? 'bg-primary/10 border-primary/30 text-primary'
              : 'bg-background hover:bg-muted text-muted-foreground'
          }`}
          title={isLooping ? 'Looping enabled' : 'Looping disabled'}
        >
          <Repeat className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={onToggleCumulative}
          className={`flex h-7 px-2 items-center gap-1 rounded-md border font-medium text-[11px] transition ${
            isCumulative
              ? 'bg-indigo-500/10 border-indigo-500/30 text-indigo-600 dark:text-indigo-400'
              : 'bg-background hover:bg-muted text-muted-foreground'
          }`}
          title="Toggle cumulative accumulation vs window slice"
        >
          <Layers className="h-3 w-3" />
          {isCumulative ? 'Cumulative' : 'Window'}
        </button>
      </div>

      {/* Formatted IST Timestamps Window */}
      <div className="flex items-center gap-2 font-mono">
        <div className="flex items-center gap-1.5 rounded-lg bg-muted/60 px-2.5 py-1 text-[11px] border">
          <Clock className="h-3.5 w-3.5 text-primary" />
          <span className="font-semibold text-foreground">
            {formatGraphIST(startMs)}
          </span>
          <span className="text-muted-foreground">→</span>
          <span className="font-semibold text-foreground">
            {formatGraphIST(endMs)}
          </span>
        </div>

        {/* Active Edges Count */}
        <span className="inline-flex items-center rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
          {visibleEdgeCount} / {totalEdgeCount} edges
        </span>
      </div>
    </div>
  );
}
