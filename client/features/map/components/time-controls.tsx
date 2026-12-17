'use client';

import { useId } from 'react';
import { cn } from '@/lib/utils';
import { Slider } from '@/components/ui/slider';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Play, Pause, SkipForward } from 'lucide-react';
import { format } from 'date-fns';
import { humanise } from '@/features/cases/lib/format';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface TimeRange {
  from: Date;
  to: Date;
}

export interface TimeControlsProps {
  range: TimeRange;
  onRangeChange: (range: TimeRange) => void;
  currentTime: Date;
  onTimeChange: (time: Date) => void;
  isPlaying: boolean;
  onPlayPause: () => void;
  speed: number; // 1 | 2 | 5 | 10
  onSpeedChange: (speed: number) => void;
  /** '' means every offence. */
  offenseType: string;
  offenseOptions: string[];
  onOffenseTypeChange: (type: string) => void;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const SPEED_OPTIONS = [1, 2, 5, 10] as const;

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Clamp a Date to a [min, max] range. */
function clampDate(d: Date, min: Date, max: Date): Date {
  if (d < min) return min;
  if (d > max) return max;
  return d;
}

/** Convert a Date to a percentage within [from, to] (0–100). */
function dateToPct(d: Date, from: Date, to: Date): number {
  const span = to.getTime() - from.getTime();
  if (span === 0) return 0;
  return Math.max(0, Math.min(100, ((d.getTime() - from.getTime()) / span) * 100));
}

/** Convert a percentage back to a Date within [from, to]. */
function pctToDate(pct: number, from: Date, to: Date): Date {
  const span = to.getTime() - from.getTime();
  return new Date(from.getTime() + (pct / 100) * span);
}

// ─── Speed chip ───────────────────────────────────────────────────────────────

function SpeedChip({
  value,
  active,
  onClick,
}: {
  value: number;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'rounded px-2 py-0.5 text-xs font-mono font-semibold transition-colors',
        active
          ? 'bg-primary text-primary-foreground'
          : 'bg-muted text-muted-foreground hover:bg-muted/70',
      )}
    >
      {value}×
    </button>
  );
}

// ─── Date input ───────────────────────────────────────────────────────────────

function DateInput({
  label,
  value,
  onChange,
  min,
  max,
}: {
  label: string;
  value: Date;
  onChange: (d: Date) => void;
  min?: Date;
  max?: Date;
}) {
  const id = useId();
  const iso = format(value, "yyyy-MM-dd'T'HH:mm");

  return (
    <label htmlFor={id} className="flex flex-col gap-0.5">
      <span className="text-[10px] text-muted-foreground font-semibold">
        {label}
      </span>
      <input
        id={id}
        type="datetime-local"
        value={iso}
        min={min ? format(min, "yyyy-MM-dd'T'HH:mm") : undefined}
        max={max ? format(max, "yyyy-MM-dd'T'HH:mm") : undefined}
        onChange={(e) => {
          const d = new Date(e.target.value);
          if (!isNaN(d.getTime())) onChange(d);
        }}
        className={cn(
          'h-7 rounded-md border border-input bg-transparent px-2 text-xs outline-none',
          'focus-visible:ring-2 focus-visible:ring-ring/50 transition-colors',
          'dark:bg-input/30',
        )}
      />
    </label>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export function TimeControls({
  range,
  onRangeChange,
  currentTime,
  onTimeChange,
  isPlaying,
  onPlayPause,
  speed,
  onSpeedChange,
  offenseType,
  offenseOptions,
  onOffenseTypeChange,
}: TimeControlsProps) {
  const scrubberPct = dateToPct(
    clampDate(currentTime, range.from, range.to),
    range.from,
    range.to,
  );

  const handleScrub = (v: number | readonly number[]) => {
    const pct = Array.isArray(v) ? (v as readonly number[])[0] : (v as number);
    onTimeChange(pctToDate(pct ?? 0, range.from, range.to));
  };

  return (
    <div
      className={cn(
        'flex flex-col gap-2 rounded-xl border border-border bg-background/90 backdrop-blur-md shadow-lg px-4 py-3',
      )}
    >
      {/* ── Row 1: date pickers + offense + jurisdiction ─────────────────── */}
      <div className="flex flex-wrap items-end gap-3">
        <DateInput
          label="From"
          value={range.from}
          onChange={(d) => onRangeChange({ ...range, from: d })}
          max={range.to}
        />
        <DateInput
          label="To"
          value={range.to}
          onChange={(d) => onRangeChange({ ...range, to: d })}
          min={range.from}
        />

        <div className="flex flex-col gap-0.5">
          <span className="text-[10px] text-muted-foreground font-semibold">
            Offence
          </span>
          <Select value={offenseType || 'ALL'} onValueChange={(v: string | null) => onOffenseTypeChange(!v || v === 'ALL' ? '' : v)}>
            <SelectTrigger size="sm" aria-label="Offence" className="w-36 text-xs">
              <SelectValue>{offenseType ? humanise(offenseType) : 'All offences'}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL" className="text-xs">All offences</SelectItem>
              {offenseOptions.map((type) => (
                <SelectItem key={type} value={type} className="text-xs">
                  {humanise(type)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* ── Row 2: play controls + scrubber ──────────────────────────────── */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {/* Play / Pause */}
        <button
          type="button"
          onClick={onPlayPause}
          aria-label={isPlaying ? 'Pause playback' : 'Play playback'}
          className={cn(
            'flex size-7 shrink-0 items-center justify-center rounded-full transition-colors',
            'bg-primary text-primary-foreground hover:bg-primary/80',
          )}
        >
          {isPlaying ? (
            <Pause className="size-3.5" />
          ) : (
            <Play className="size-3.5" />
          )}
        </button>

        {/* Speed chips */}
        <div className="flex items-center gap-1">
          <SkipForward className="size-3 text-muted-foreground shrink-0" />
          {SPEED_OPTIONS.map((s) => (
            <SpeedChip
              key={s}
              value={s}
              active={speed === s}
              onClick={() => onSpeedChange(s)}
            />
          ))}
        </div>

        {/* Current time label */}
        <span className="text-[10px] tabular-nums text-muted-foreground whitespace-nowrap">
          {format(clampDate(currentTime, range.from, range.to), 'd MMM yyyy HH:mm')}
        </span>

        {/* Scrubber */}
        <div className="order-last min-w-0 basis-full sm:order-none sm:flex-1 sm:basis-0">
          <Slider
            min={0}
            max={100}
            step={0.1}
            value={[scrubberPct]}
            onValueChange={handleScrub}
            aria-label="Time scrubber"
          />
        </div>

        {/* Range end label */}
        <span className="text-[10px] tabular-nums text-muted-foreground whitespace-nowrap">
          {format(range.to, 'd MMM yyyy')}
        </span>
      </div>
    </div>
  );
}
