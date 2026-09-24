'use client';

import type { CrimeZoneScore } from '../hooks/use-map-data';
import { AlertTriangle } from 'lucide-react';

interface WebGLFallbackProps {
  zones: CrimeZoneScore[];
  isLoading: boolean;
}

function formatIST(isoString: string): string {
  try {
    return new Date(isoString).toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return isoString;
  }
}

const BAND_CLASSES: Record<string, string> = {
  RED: 'bg-red-500/20 text-red-400 border-red-500/30',
  AMBER: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
  GREEN: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
};

export function WebGLFallback({ zones, isLoading }: WebGLFallbackProps) {
  return (
    <div className="flex flex-col h-full w-full gap-4 p-4 bg-background">
      <div className="flex items-start gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-4">
        <AlertTriangle className="h-5 w-5 text-amber-400 mt-0.5 shrink-0" />
        <div>
          <p className="font-medium text-amber-300">WebGL not available</p>
          <p className="text-sm text-amber-300/70 mt-0.5">
            The interactive map requires WebGL. Showing tabular view of zone data.
            Enable hardware acceleration in your browser settings for the full map experience.
          </p>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12 text-muted-foreground text-sm">
          Loading zone data…
        </div>
      ) : zones.length === 0 ? (
        <div className="flex items-center justify-center py-12 text-muted-foreground text-sm">
          No zone data available.
        </div>
      ) : (
        <div className="overflow-auto rounded-md border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/50 text-muted-foreground">
                <th className="px-4 py-3 text-left font-medium">H3 Index</th>
                <th className="px-4 py-3 text-left font-medium">Offense Type</th>
                <th className="px-4 py-3 text-right font-medium">Risk Score</th>
                <th className="px-4 py-3 text-center font-medium">Band</th>
                <th className="px-4 py-3 text-left font-medium">Recorded At (IST)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {zones.map((zone) => (
                <tr key={zone.h3Index} className="hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                    {zone.h3Index}
                  </td>
                  <td className="px-4 py-3 text-foreground/80">
                    {zone.offenseType ?? 'All'}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {zone.riskScore.toFixed(3)}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span
                      className={`inline-block rounded border px-2 py-0.5 text-xs font-medium ${BAND_CLASSES[zone.band] ?? ''}`}
                    >
                      {zone.band}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {formatIST(zone.computedAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="text-xs text-muted-foreground mt-auto">
        Data reflects recorded incident reporting patterns, not predicted crime.
      </p>
    </div>
  );
}
