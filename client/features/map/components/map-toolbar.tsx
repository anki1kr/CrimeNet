'use client';

import { useState, useRef, useEffect } from 'react';
import { cn } from '@/lib/utils';
import { Input } from '@/components/ui/input';
import {
  Pentagon, Circle, Ruler, Maximize2, Download,
  Mountain, Sun, Moon, Monitor, Search, Loader2, X,
} from 'lucide-react';

export type DrawMode = 'none' | 'polygon' | 'circle';

export interface MapToolbarProps {
  drawMode: DrawMode;
  onDrawModeChange: (mode: DrawMode) => void;
  onMeasureToggle: () => void;
  isMeasuring: boolean;
  onFitToJurisdiction: () => void;
  onExportSnapshot: () => void;
  isExporting: boolean;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  coordinate?: [number, number]; // [lng, lat]
  theme: 'dark' | 'light' | 'grayscale';
  onThemeChange: (theme: 'dark' | 'light' | 'grayscale') => void;
  on3DToggle: () => void;
  is3D: boolean;
}

interface GeocodeResult { id: string; name: string; lat: number; lng: number }

function ToolButton({
  label, icon, onClick, active = false, disabled = false,
}: {
  label: string; icon: React.ReactNode; onClick: () => void;
  active?: boolean; disabled?: boolean;
}) {
  return (
    <button
      type="button" title={label} aria-label={label}
      aria-pressed={active} disabled={disabled} onClick={onClick}
      className={cn(
        'flex size-8 items-center justify-center rounded-lg transition-colors',
        'disabled:pointer-events-none disabled:opacity-40',
        active
          ? 'bg-primary text-primary-foreground shadow-sm'
          : 'text-muted-foreground hover:bg-muted hover:text-foreground',
      )}
    >
      {icon}
    </button>
  );
}

function GeoSearch({
  query, onQueryChange, onSelect,
}: {
  query: string;
  onQueryChange: (q: string) => void;
  onSelect: (r: GeocodeResult) => void;
}) {
  const [results, setResults] = useState<GeocodeResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const debRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const q = query.trim();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (q.length < 2) { setResults([]); setOpen(false); return; }
    if (debRef.current) clearTimeout(debRef.current);
    debRef.current = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/map/geocode?q=${encodeURIComponent(q)}`);
        if (res.ok) {
          const data = (await res.json()) as GeocodeResult[];
          setResults(data);
          setOpen(data.length > 0);
        }
      } catch { /* swallow */ } finally { setLoading(false); }
    }, 350);
    return () => { if (debRef.current) clearTimeout(debRef.current); };
  }, [query]);

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node))
        setOpen(false);
    };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  return (
    <div ref={wrapRef} className="relative">
      <div className="relative flex items-center">
        <Search className="pointer-events-none absolute left-2 size-3.5 text-muted-foreground" />
        <Input
          className="h-8 pl-7 pr-7 text-xs w-44"
          placeholder="Search location…"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          aria-label="Geocode search"
          aria-autocomplete="list"
          aria-expanded={open}
        />
        {loading ? (
          <Loader2 className="pointer-events-none absolute right-2 size-3.5 text-muted-foreground animate-spin" />
        ) : query.length > 0 ? (
          <button
            type="button" aria-label="Clear search"
            onClick={() => { onQueryChange(''); setResults([]); setOpen(false); }}
            className="absolute right-2 text-muted-foreground hover:text-foreground"
          >
            <X className="size-3.5" />
          </button>
        ) : null}
      </div>
      {open && results.length > 0 && (
        <ul
          role="listbox" aria-label="Search results"
          className="absolute left-0 top-full mt-1 z-30 w-56 rounded-lg border border-border bg-popover shadow-lg max-h-52 overflow-y-auto"
        >
          {results.map((r) => (
            <li key={r.id}>
              <button
                type="button" role="option" aria-selected={false}
                onClick={() => { onSelect(r); onQueryChange(r.name); setOpen(false); }}
                className="w-full px-3 py-2 text-left text-xs hover:bg-accent hover:text-accent-foreground transition-colors"
              >
                {r.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const THEMES: Array<'dark' | 'light' | 'grayscale'> = ['dark', 'light', 'grayscale'];

function ThemeIcon({ theme }: { theme: 'dark' | 'light' | 'grayscale' }) {
  if (theme === 'light') return <Sun className="size-4" />;
  if (theme === 'grayscale') return <Monitor className="size-4" />;
  return <Moon className="size-4" />;
}

export function MapToolbar({
  drawMode, onDrawModeChange, onMeasureToggle, isMeasuring,
  onFitToJurisdiction, onExportSnapshot, isExporting,
  searchQuery, onSearchChange, coordinate,
  theme, onThemeChange, on3DToggle, is3D,
}: MapToolbarProps) {
  const nextTheme = THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length]!;
  const toggleDraw = (mode: DrawMode) =>
    onDrawModeChange(drawMode === mode ? 'none' : mode);

  return (
    <div className="flex flex-col gap-2">
      {/* Geocoder search */}
      <div className="rounded-xl border border-border bg-background/90 backdrop-blur-md shadow-lg p-1.5">
        <GeoSearch
          query={searchQuery}
          onQueryChange={onSearchChange}
          onSelect={() => {/* pan handled by map-view via coordinate prop */}}
        />
      </div>

      {/* Vertical tool buttons */}
      <div className="flex flex-col gap-1 rounded-xl border border-border bg-background/90 backdrop-blur-md shadow-lg p-1.5">
        <ToolButton
          label="Draw polygon"
          icon={<Pentagon className="size-4" />}
          active={drawMode === 'polygon'}
          onClick={() => toggleDraw('polygon')}
        />
        <ToolButton
          label="Draw circle"
          icon={<Circle className="size-4" />}
          active={drawMode === 'circle'}
          onClick={() => toggleDraw('circle')}
        />
        <div className="mx-1 h-px bg-border" />
        <ToolButton
          label="Measure distance"
          icon={<Ruler className="size-4" />}
          active={isMeasuring}
          onClick={onMeasureToggle}
        />
        <ToolButton
          label="Fit to jurisdiction"
          icon={<Maximize2 className="size-4" />}
          onClick={onFitToJurisdiction}
        />
        <div className="mx-1 h-px bg-border" />
        <ToolButton
          label={is3D ? 'Disable 3D' : 'Enable 3D'}
          icon={<Mountain className="size-4" />}
          active={is3D}
          onClick={on3DToggle}
        />
        <ToolButton
          label={`Switch to ${nextTheme} theme`}
          icon={<ThemeIcon theme={theme} />}
          onClick={() => onThemeChange(nextTheme)}
        />
        <div className="mx-1 h-px bg-border" />
        <ToolButton
          label="Export snapshot"
          icon={isExporting
            ? <Loader2 className="size-4 animate-spin" />
            : <Download className="size-4" />}
          disabled={isExporting}
          onClick={onExportSnapshot}
        />
      </div>

      {/* Coordinate display */}
      {coordinate && (
        <div className="rounded-lg border border-border bg-background/90 backdrop-blur-md shadow px-2.5 py-1.5 text-[10px] font-mono tabular-nums text-muted-foreground text-center">
          {coordinate[1].toFixed(5)}°N<br />
          {coordinate[0].toFixed(5)}°E
        </div>
      )}
    </div>
  );
}
