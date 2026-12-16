'use client';

import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { X, AlertTriangle, Info } from 'lucide-react';
import { format } from 'date-fns';
import Link from 'next/link';
import { humanise } from '@/features/cases/lib/format';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface MapPanelCase {
  id: string;
  /** May be masked per P22 — show as-is, server masks. */
  title: string;
  offenseType: string;
  status: string;
  occurredAt: string;
  location?: string;
  caseNumber?: string;
}

export interface MapPanelProps {
  isOpen: boolean;
  onClose: () => void;
  title: string; // e.g. "H3 Cell: 8928308280fffff" | "3 incidents"
  cases: MapPanelCase[];
  isLoading: boolean;
  h3Index?: string;
  coordinate?: [number, number]; // [lng, lat]
  riskScore?: number; // 0–1
  sampleSize?: number;
  uncertainty?: string; // "Low (n<5)" | "Moderate" | "High"
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function riskColor(score: number): string {
  if (score >= 0.66) return 'bg-destructive/20 text-destructive border-destructive/30';
  if (score >= 0.33) return 'bg-amber-500/20 text-amber-700 border-amber-500/30 dark:text-amber-400';
  return 'bg-emerald-500/20 text-emerald-700 border-emerald-500/30 dark:text-emerald-400';
}

function riskLabel(score: number): string {
  if (score >= 0.66) return 'High';
  if (score >= 0.33) return 'Moderate';
  return 'Low';
}

function offenseBadgeVariant(
  type: string,
): 'default' | 'secondary' | 'destructive' | 'outline' {
  switch (type) {
    case 'MURDER':
    case 'KIDNAPPING':
      return 'destructive';
    case 'ROBBERY':
    case 'ASSAULT':
      return 'default';
    default:
      return 'outline';
  }
}

function formatOccurredAt(raw: string): string {
  try {
    return format(new Date(raw), 'd MMM yyyy, HH:mm');
  } catch {
    return raw;
  }
}

// ─── Skeleton loader ──────────────────────────────────────────────────────────

function PanelSkeleton() {
  return (
    <div className="flex flex-col gap-3 p-4">
      <Skeleton className="h-4 w-3/4" />
      <Skeleton className="h-3 w-1/2" />
      <div className="mt-2 space-y-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="space-y-2">
            <Skeleton className="h-3.5 w-full" />
            <Skeleton className="h-3 w-2/3" />
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Single case row ──────────────────────────────────────────────────────────

function CaseRow({ c }: { c: MapPanelCase }) {
  return (
    <Link
      href={`/cases/${c.id}`}
      className={cn(
        'block rounded-lg border border-border bg-muted/20 px-3 py-2.5',
        'hover:bg-muted/50 transition-colors group',
      )}
    >
      <div className="flex items-start gap-2">
        <div className="flex-1 min-w-0">
          <p className="text-xs font-medium truncate group-hover:text-primary transition-colors">
            {c.title}
          </p>
          {c.caseNumber && (
            <p className="text-[10px] text-muted-foreground mt-0.5">
              {c.caseNumber}
            </p>
          )}
          <p className="text-[10px] text-muted-foreground mt-0.5 truncate">
            {[formatOccurredAt(c.occurredAt), c.location, c.status].filter(Boolean).join(' · ')}
          </p>
        </div>
        <Badge
          variant={offenseBadgeVariant(c.offenseType)}
          className="shrink-0 text-[10px]"
        >
          {humanise(c.offenseType)}
        </Badge>
      </div>
    </Link>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export function MapPanel({
  isOpen,
  onClose,
  title,
  cases,
  isLoading,
  h3Index,
  coordinate,
  riskScore,
  sampleSize,
  uncertainty,
}: MapPanelProps) {
  return (
    <aside
      role="complementary"
      aria-label="Location details"
      aria-hidden={!isOpen}
      className={cn(
        'absolute right-0 top-0 h-full w-[360px] flex flex-col',
        'border-l border-border bg-background/95 backdrop-blur-md shadow-2xl',
        'transition-transform duration-300 ease-in-out z-20',
        isOpen ? 'translate-x-0' : 'translate-x-full',
      )}
    >
      {/* ── Header ──────────────────────────────────────────────────────── */}
      <div className="flex items-start gap-2 border-b border-border px-4 py-3">
        <div className="flex-1 min-w-0">
          <h2 className="text-sm font-semibold truncate">{title}</h2>
          {h3Index && (
            <p className="text-[10px] font-mono text-muted-foreground mt-0.5 truncate">
              {h3Index}
            </p>
          )}
          {coordinate && (
            <p className="text-[10px] font-mono text-muted-foreground mt-0.5">
              {coordinate[1].toFixed(5)}°N, {coordinate[0].toFixed(5)}°E
            </p>
          )}
        </div>

        {/* Risk score badge */}
        {riskScore !== undefined && (
          <span
            className={cn(
              'shrink-0 rounded-md border px-2 py-0.5 text-xs font-semibold',
              riskColor(riskScore),
            )}
          >
            {riskLabel(riskScore)} risk · {Math.round(riskScore * 100)}
          </span>
        )}

        <button
          type="button"
          onClick={onClose}
          aria-label="Close panel"
          className={cn(
            'shrink-0 ml-1 rounded-md p-1 text-muted-foreground',
            'hover:bg-muted hover:text-foreground transition-colors',
          )}
        >
          <X className="size-4" />
        </button>
      </div>

      {/* ── Uncertainty hint ─────────────────────────────────────────────── */}
      {(sampleSize !== undefined || uncertainty) && !isLoading && (
        <div className="flex items-center gap-1.5 border-b border-border bg-amber-500/5 px-4 py-2">
          <AlertTriangle className="size-3 shrink-0 text-amber-500" />
          <p className="text-[10px] text-muted-foreground">
            Based on{' '}
            {sampleSize !== undefined ? `${sampleSize} incident${sampleSize !== 1 ? 's' : ''}` : 'unknown sample'}
            {uncertainty ? ` (${uncertainty.toLowerCase()} confidence)` : ''}.
          </p>
        </div>
      )}

      {/* ── Ethics disclaimer ────────────────────────────────────────────── */}
      <div className="flex items-center gap-1.5 border-b border-border bg-muted/30 px-4 py-2">
        <Info className="size-3 shrink-0 text-muted-foreground" />
        <p className="text-[10px] text-muted-foreground">
          Recorded incidents only — not predictive.
        </p>
      </div>

      {/* ── Body ────────────────────────────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto min-h-0 p-4">
        {isLoading ? (
          <PanelSkeleton />
        ) : cases.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-32 gap-2 text-center">
            <p className="text-sm text-muted-foreground">
              No incident shown on the map is recorded here.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            <p className="text-[10px] text-muted-foreground">
              {cases.length} case{cases.length !== 1 ? 's' : ''} in view
            </p>
            {cases.map((c) => (
              <CaseRow key={c.id} c={c} />
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
