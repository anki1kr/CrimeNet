'use client';

import { useState } from 'react';
import type React from 'react';
import { cn } from '@/lib/utils';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
import {
  MapPin,
  Layers,
  Activity,
  Navigation,
} from 'lucide-react';

// ─── Types ───────────────────────────────────────────────────────────────────

export interface LayerConfig {
  id: string;
  label: string;
  visible: boolean;
  opacity: number; // 0–1
  icon: React.ReactNode;
}

export interface LegendItem {
  label: string;
  color: string;
  range?: string;
}

interface LayerManagerProps {
  layers: LayerConfig[];
  onToggle: (id: string) => void;
  onOpacityChange: (id: string, value: number) => void;
  legendItems?: LegendItem[];
  className?: string;
}

// ─── Default layer definitions (icons only — no data) ────────────────────────

export const DEFAULT_LAYER_IDS = [
  'h3-risk',
  'incidents',
  'heatmap',
  'trails',
] as const;

export type LayerId = (typeof DEFAULT_LAYER_IDS)[number];

export function defaultIconForLayer(id: LayerId): React.ReactNode {
  switch (id) {
    case 'h3-risk':
      return <Layers className="size-3.5" />;
    case 'incidents':
      return <MapPin className="size-3.5" />;
    case 'heatmap':
      return <Activity className="size-3.5" />;
    case 'trails':
      return <Navigation className="size-3.5" />;
    default:
      return <Layers className="size-3.5" />;
  }
}

// ─── Single layer row ─────────────────────────────────────────────────────────

interface LayerRowProps {
  layer: LayerConfig;
  onToggle: (id: string) => void;
  onOpacityChange: (id: string, value: number) => void;
}

function LayerRow({ layer, onToggle, onOpacityChange }: LayerRowProps) {
  const pct = Math.round(layer.opacity * 100);

  return (
    <div className="group flex flex-col gap-1 rounded-md px-2 py-1.5 hover:bg-muted/40 transition-colors">
      {/* Row: toggle + icon + label + opacity% */}
      <div className="flex items-center gap-2">
        <Switch
          checked={layer.visible}
          onCheckedChange={() => onToggle(layer.id)}
          size="sm"
          aria-label={`Toggle ${layer.label}`}
        />
        <span
          className={cn(
            'text-muted-foreground shrink-0',
            !layer.visible && 'opacity-40',
          )}
        >
          {layer.icon}
        </span>
        <span
          className={cn(
            'flex-1 truncate text-xs font-medium',
            !layer.visible && 'text-muted-foreground',
          )}
        >
          {layer.label}
        </span>
        <span className="text-[10px] tabular-nums text-muted-foreground w-7 text-right">
          {pct}%
        </span>
      </div>

      {/* Opacity slider — only shown when visible */}
      {layer.visible && (
        <div className="pl-9 pr-1">
          <Slider
            min={0}
            max={100}
            value={[pct]}
            onValueChange={(v: number | readonly number[]) => {
              const val = Array.isArray(v)
                ? (v as readonly number[])[0]
                : (v as number);
              onOpacityChange(layer.id, (val ?? 0) / 100);
            }}
            aria-label={`${layer.label} opacity`}
            className="h-3"
          />
        </div>
      )}
    </div>
  );
}

// ─── Legend ───────────────────────────────────────────────────────────────────

function Legend({ items }: { items: LegendItem[] }) {
  if (items.length === 0) return null;
  return (
    <div className="mt-2 border-t border-border pt-2 px-2">
      <p className="text-[10px] text-muted-foreground mb-1.5 font-semibold">
        Incident score per cell
      </p>
      <ul className="space-y-1">
        {items.map((item) => (
          <li key={item.label} className="flex items-center gap-2 text-xs">
            <span
              className="inline-block size-2.5 shrink-0 rounded-sm"
              style={{ backgroundColor: item.color }}
            />
            <span className="flex-1 truncate">{item.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export function LayerManager({
  layers,
  onToggle,
  onOpacityChange,
  legendItems = [],
  className,
}: LayerManagerProps) {
  // On a phone the panel would cover the whole map, so it starts closed there.
  const [open, setOpen] = useState(() => !window.matchMedia?.('(max-width: 640px)').matches);
  return (
    <aside
      className={cn(
        'flex flex-col w-56 shrink-0 rounded-xl border border-border bg-background/90 backdrop-blur-md shadow-lg',
        className,
      )}
    >
      {/* Header */}
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className={cn('flex w-full items-center gap-2 px-3 py-2 text-left', open && 'border-b border-border')}
      >
        <Layers className="size-3.5 text-muted-foreground" />
        <span className="text-xs font-semibold text-foreground">
          Map layers
        </span>
      </button>

      {open && (
      <>
      {/* Layer list */}
      <div className="flex-1 overflow-y-auto py-1 min-h-0">
        {layers.length === 0 ? (
          <p className="px-3 py-4 text-xs text-muted-foreground text-center">
            No layers configured.
          </p>
        ) : (
          layers.map((layer) => (
            <LayerRow
              key={layer.id}
              layer={layer}
              onToggle={onToggle}
              onOpacityChange={onOpacityChange}
            />
          ))
        )}
      </div>

      {/* Legend */}
      {legendItems.length > 0 && <Legend items={legendItems} />}

      {/* Disclaimer */}
      <div className="border-t border-border px-2 py-2">
        <p className="text-[10px] leading-4 text-muted-foreground">
          Hexagons count incidents of the last 30 days, whatever dates are
          chosen below. They show what was reported, not predicted crime.
        </p>
      </div>
      </>
      )}
    </aside>
  );
}
