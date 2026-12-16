"use client";

import React from 'react';

/**
 * CrimeNet Command Map — MapLibre GL + deck.gl MapboxOverlay
 *
 * Replaces the previous @vis.gl/react-google-maps + GoogleMapsOverlay implementation.
 * No external tile servers or Google Maps APIs are used.
 * All tiles are served from the self-hosted PMTiles file.
 *
 * Key invariants:
 * - No NEXT_PUBLIC_GOOGLE_MAPS_API_KEY dependency
 * - MAP_TILES_URL controls tile source (pmtiles:// or HTTP)
 * - MAP_INITIAL_VIEW from env — never a hard-coded city
 * - One WebGL context (MapboxOverlay shares the map's context)
 * - Graceful WebGL fallback renders a table view
 */

import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { MapboxOverlay } from '@deck.gl/mapbox';

if (typeof window !== 'undefined') {
  maplibregl.setWorkerUrl('/maplibre-gl-worker.mjs');
}

import { MAP_TILES_URL, MAP_STYLE_NAME, MAP_INITIAL_VIEW, MAP_ATTRIBUTION } from '../lib/map-config';
import { apiClient } from '@/lib/api/client';
import { INLINE_ERRORS } from '@/lib/api/inline-errors';
import { registerPMTilesProtocol } from '../lib/pmtiles-protocol';
import { getMapStyle, getPlainStyle, hasBasemap } from '../lib/map-style';
import { computeColorRamp } from '../lib/color-ramp';
import { useMapZones, useMapIncidents, type LocationTrail, type MapIncident } from '../hooks/use-map-data';
import { useMapLayers } from '../hooks/use-map-layers';
import { panelCases, type MapSelection } from '../lib/panel-cases';
import { humanise } from '@/features/cases/lib/format';
import { cn } from '@/lib/utils';
import type { LayerVisibility, LayerOpacity } from '../hooks/use-map-layers';
import type { MapTheme } from '../lib/map-config';
import { MapSrTableAlternative } from '@/features/core/components/sr-table-alternative';

// Lazy-loaded panel/toolbar/control components
import dynamic from 'next/dynamic';

const LayerManager = dynamic(
  () => import('./layer-manager').then((m) => ({ default: m.LayerManager })),
  { ssr: false },
);
const TimeControls = dynamic(
  () => import('./time-controls').then((m) => ({ default: m.TimeControls })),
  { ssr: false },
);
const MapPanel = dynamic(
  () => import('./map-panel').then((m) => ({ default: m.MapPanel })),
  { ssr: false },
);
const MapToolbar = dynamic(
  () => import('./map-toolbar').then((m) => ({ default: m.MapToolbar })),
  { ssr: false },
);
const WebGLFallback = dynamic(
  () => import('./webgl-fallback').then((m) => ({ default: m.WebGLFallback })),
  { ssr: false },
);

// ── Utilities ──────────────────────────────────────────────────────────────

function detectWebGL(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const canvas = document.createElement('canvas');
    return !!(
      canvas.getContext('webgl') ||
      canvas.getContext('experimental-webgl') ||
      canvas.getContext('webgl2')
    );
  } catch {
    return false;
  }
}

const DEFAULT_TIME_RANGE = {
  from: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
  to: new Date(),
};

const DEFAULT_VISIBILITY: LayerVisibility = {
  'h3-risk': true,
  'incidents': true,
  'heatmap': false,
  'trails': false,
};

const DEFAULT_OPACITY: LayerOpacity = {
  'h3-risk': 0.85,
  'incidents': 0.9,
  'heatmap': 0.6,
  'trails': 0.8,
};

/** The base map and the data drawn over it are separate canvases; copy both while they are fresh. */
function composeSnapshot(map: maplibregl.Map, overlay: MapboxOverlay | null): Promise<string> {
  return new Promise((resolve, reject) => {
    map.once('render', () => {
      const base = map.getCanvas();
      const out = document.createElement('canvas');
      out.width = base.width;
      out.height = base.height;
      const context = out.getContext('2d');
      if (!context) return reject(new Error('This browser cannot draw the image.'));
      context.drawImage(base, 0, 0);
      const top = overlay?.getCanvas();
      if (top) context.drawImage(top, 0, 0, out.width, out.height);
      resolve(out.toDataURL('image/png'));
    });
    map.triggerRepaint();
  });
}

// ── Component ──────────────────────────────────────────────────────────────

/** Movement trails are not built yet, so the layer has nothing to draw and no switch. */
const NO_TRAILS: LocationTrail[] = [];

export function MapView() {
  const mapContainer = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const overlayRef = useRef<MapboxOverlay | null>(null);
  const animFrameRef = useRef<number | null>(null);

  const [webGLAvailable] = useState(detectWebGL);
  const [mapReady, setMapReady] = useState(false);
  /** Unknown until the server has been asked for the tile file. */
  const [basemap, setBasemap] = useState<boolean>();

  useEffect(() => {
    void hasBasemap(MAP_TILES_URL).then(setBasemap);
  }, []);
  const [coordinate, setCoordinate] = useState<[number, number] | undefined>();

  // Layer state
  const [visibility, setVisibility] = useState<LayerVisibility>(DEFAULT_VISIBILITY);
  const [opacity, setOpacity] = useState<LayerOpacity>(DEFAULT_OPACITY);
  const [is3D, setIs3D] = useState(false);
  const [theme, setTheme] = useState<MapTheme>(MAP_STYLE_NAME);

  // Time controls
  const [timeRange, setTimeRange] = useState(DEFAULT_TIME_RANGE);
  const [currentTime, setCurrentTime] = useState<Date>(DEFAULT_TIME_RANGE.to);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playSpeed, setPlaySpeed] = useState(1);
  const [offenseType, setOffenseType] = useState('');

  // Panel state
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelTitle, setPanelTitle] = useState('');
  const [panelH3, setPanelH3] = useState<string | undefined>();
  const [panelRisk, setPanelRisk] = useState<number | undefined>();
  const [panelSample, setPanelSample] = useState<number | undefined>();
  const [selection, setSelection] = useState<MapSelection | null>(null);

  // Toolbar state
  const [isExporting, setIsExporting] = useState(false);
  const [snapshotError, setSnapshotError] = useState<string>();

  // Data queries
  const zonesQuery = useMapZones({ offenseType: offenseType || undefined, windowDays: 30 });
  const incidentsQuery = useMapIncidents(timeRange, {});

  const zones = React.useMemo(() => zonesQuery.data ?? [], [zonesQuery.data]);
  const allIncidents = React.useMemo(() => incidentsQuery.data ?? [], [incidentsQuery.data]);
  const offenseOptions = React.useMemo(
    () => [...new Set(allIncidents.map((incident) => incident.offenseType))].sort(),
    [allIncidents],
  );
  // The offence filter, then everything that had happened by the point the slider shows.
  const incidents = React.useMemo(
    () =>
      allIncidents.filter(
        (incident) =>
          (!offenseType || incident.offenseType === offenseType) &&
          Date.parse(incident.occurredAt) <= currentTime.getTime(),
      ),
    [allIncidents, offenseType, currentTime],
  );

  // Colour ramp computed from live data
  const colorRamp = useMemo(
    () => computeColorRamp(zones.map((z) => z.riskScore)),
    [zones],
  );

  // Callbacks
  const handleHexClick = useCallback(
    (h3Index: string, riskScore: number, sampleSize: number | undefined) => {
      setPanelTitle(`Cell: ${h3Index.slice(0, 12)}…`);
      setPanelH3(h3Index);
      setPanelRisk(riskScore);
      setPanelSample(sampleSize);
      setSelection({ kind: 'cell', h3Index });
      setPanelOpen(true);
    },
    [],
  );

  const handleIncidentClick = useCallback((incident: MapIncident) => {
    setPanelTitle(`Incident: ${humanise(incident.offenseType).toLowerCase()}`);
    setSelection({ kind: 'point', lat: incident.lat, lng: incident.lng });
    setPanelH3(undefined);
    setPanelRisk(undefined);
    setPanelSample(undefined);
    setPanelOpen(true);
  }, []);

  // deck.gl layers
  const layers = useMapLayers({
    zones,
    incidents,
    trails: NO_TRAILS,
    colorRamp,
    visibility,
    opacity,
    is3D,
    currentTime: currentTime.getTime(),
    onHexClick: handleHexClick,
    onIncidentClick: handleIncidentClick,
    onClusterClick: undefined,
  });

  // ── MapLibre initialisation ────────────────────────────────────────────

  useEffect(() => {
    if (!webGLAvailable || !mapContainer.current || mapRef.current) return;

    registerPMTilesProtocol(maplibregl);

    const map = new maplibregl.Map({
      container: mapContainer.current,
      style: getPlainStyle(theme),
      center: [MAP_INITIAL_VIEW.longitude, MAP_INITIAL_VIEW.latitude],
      zoom: MAP_INITIAL_VIEW.zoom,
      bearing: MAP_INITIAL_VIEW.bearing,
      pitch: MAP_INITIAL_VIEW.pitch,
      attributionControl: false,
    });

    map.addControl(
      new maplibregl.AttributionControl({ customAttribution: MAP_ATTRIBUTION }),
      'bottom-right',
    );
    map.addControl(new maplibregl.NavigationControl({ showCompass: true }), 'bottom-right');
    map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');

    map.on('load', () => {
      const overlay = new MapboxOverlay({ layers: [], deviceProps: { webgl: { preserveDrawingBuffer: true } } });
      map.addControl(overlay as any);
      overlayRef.current = overlay;
      setMapReady(true);
    });

    map.on('mousemove', (e) => {
      setCoordinate([e.lngLat.lng, e.lngLat.lat]);
    });

    mapRef.current = map;

    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      map.remove();
      mapRef.current = null;
      overlayRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [webGLAvailable]);

  // Open on the recorded incidents, once; after that the view is the officer's.
  const fittedRef = useRef(false);
  useEffect(() => {
    if (!mapReady || !mapRef.current || fittedRef.current || incidents.length === 0) return;
    const bounds = new maplibregl.LngLatBounds();
    for (const incident of incidents) bounds.extend([incident.lng, incident.lat]);
    mapRef.current.fitBounds(bounds, { padding: 120, maxZoom: 11, duration: 0 });
    fittedRef.current = true;
  }, [mapReady, incidents]);

  // Sync layers to overlay
  useEffect(() => {
    if (overlayRef.current) {
      overlayRef.current.setProps({ layers });
    }
  }, [layers]);

  // Swap style on theme change, and once the basemap is known to exist
  useEffect(() => {
    if (mapReady && mapRef.current) {
      mapRef.current.setStyle(basemap ? getMapStyle(MAP_TILES_URL, theme) : getPlainStyle(theme));
    }
  }, [theme, mapReady, basemap]);

  // Raised cells are only visible from an angle.
  useEffect(() => {
    if (mapReady) mapRef.current?.easeTo({ pitch: is3D ? 45 : 0, duration: 0 });
  }, [is3D, mapReady]);

  // Time playback
  useEffect(() => {
    if (!isPlaying) {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      return;
    }
    const stepMs = 3_600_000 * playSpeed; // advance 1h * speed per animation frame (~16ms)
    let last: number | null = null;

    const tick = (ts: number) => {
      if (last !== null) {
        const delta = ts - last;
        setCurrentTime((prev) => {
          const next = new Date(prev.getTime() + (delta / 16) * stepMs);
          if (next >= timeRange.to) {
            setIsPlaying(false);
            return timeRange.to;
          }
          return next;
        });
      }
      last = ts;
      animFrameRef.current = requestAnimationFrame(tick);
    };
    animFrameRef.current = requestAnimationFrame(tick);
    return () => { if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current); };
  }, [isPlaying, playSpeed, timeRange.to]);

  // Snapshot export. The export is written to the audit log first; no record, no file.
  const handleExportSnapshot = useCallback(async () => {
    const map = mapRef.current;
    if (!map) return;
    setIsExporting(true);
    setSnapshotError(undefined);
    try {
      const dataUrl = await composeSnapshot(map, overlayRef.current);
      const buffer = await (await fetch(dataUrl)).arrayBuffer();
      const hash = await crypto.subtle.digest('SHA-256', buffer);
      const sha256 = Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('');

      const res = await apiClient.POST('/api/audit/snapshot', {
        body: { sha256, exportedAt: new Date().toISOString() },
        headers: INLINE_ERRORS,
      });
      if (res.error) throw new Error(res.error.message);

      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `crimenet-map-${Date.now()}.png`;
      link.click();
    } catch (error) {
      setSnapshotError(error instanceof Error && error.message ? error.message : 'The request failed.');
    } finally {
      setIsExporting(false);
    }
  }, []);

  // ── WebGL fallback ─────────────────────────────────────────────────────

  if (!webGLAvailable) {
    return (
      <WebGLFallback
        zones={zones}
        isLoading={zonesQuery.isLoading}
      />
    );
  }

  // ── Render ────────────────────────────────────────────────────────────

  return (
    <div className="relative h-full w-full overflow-hidden rounded-md border bg-[#0d1117]" data-testid="command-map">
      {/* Screen-reader accessible tabular alternative for geospatial canvas */}
      <MapSrTableAlternative zones={zonesQuery.data} incidents={incidentsQuery.data} />

      {/* MapLibre canvas */}
      {/* The library's stylesheet forces `position: relative` on its container, so the wrapper positions it. */}
      <div className="absolute inset-0">
        <div ref={mapContainer} className="h-full w-full" data-testid="map-canvas" />
      </div>
      {basemap === false && (
        <p role="status" className="absolute top-2 left-2 right-16 z-10 rounded-md border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground sm:top-3 sm:right-auto sm:left-1/2 sm:-translate-x-1/2">
          No street map tiles are installed on this server. Incidents are plotted on a blank background.
        </p>
      )}

      {snapshotError && (
        <p role="alert" className="absolute top-14 left-1/2 z-20 -translate-x-1/2 rounded-md border border-destructive bg-card px-3 py-1.5 text-xs text-destructive">
          The snapshot was not saved: {snapshotError}
        </p>
      )}

      {/* Layer Manager (left side, overlaid) */}
      <div className="absolute left-0 top-0 bottom-20 z-10 flex items-start pointer-events-none">
        <div className="pointer-events-auto m-2 mt-20 sm:mt-14">
          <LayerManager
            layers={[
              { id: 'h3-risk', label: 'Incident cells', visible: visibility['h3-risk'], opacity: opacity['h3-risk'], icon: null },
              { id: 'incidents', label: 'Incidents', visible: visibility['incidents'], opacity: opacity['incidents'], icon: null },
              { id: 'heatmap', label: 'Heat map', visible: visibility['heatmap'], opacity: opacity['heatmap'], icon: null },
            ]}
            legendItems={colorRamp.legendItems.map((li) => ({
              label: li.label,
              color: li.colorHex,
              range: li.range,
            }))}
            onToggle={(id) =>
              setVisibility((prev) => ({ ...prev, [id]: !prev[id as keyof LayerVisibility] }))
            }
            onOpacityChange={(id, val) =>
              setOpacity((prev) => ({ ...prev, [id]: val }))
            }
          />
        </div>
      </div>

      {/* Map Toolbar (top-right) */}
      <div 
        className={cn(
          "absolute top-0 z-10 m-2 transition-all duration-300 ease-in-out",
          panelOpen ? "right-[360px]" : "right-0"
        )}
      >
        <MapToolbar
          onExportSnapshot={handleExportSnapshot}
          isExporting={isExporting}
          coordinate={coordinate}
          theme={theme}
          onThemeChange={setTheme}
          on3DToggle={() => setIs3D((p) => !p)}
          is3D={is3D}
        />
      </div>

      {/* Time Controls (bottom bar) */}
      <div className="absolute bottom-0 left-0 right-0 z-10">
        <TimeControls
          range={timeRange}
          onRangeChange={(range) => {
            setTimeRange(range);
            setCurrentTime(range.to);
            setIsPlaying(false);
          }}
          currentTime={currentTime}
          onTimeChange={setCurrentTime}
          isPlaying={isPlaying}
          onPlayPause={() => {
            // Playing from the end starts again from the beginning.
            if (!isPlaying && currentTime >= timeRange.to) setCurrentTime(timeRange.from);
            setIsPlaying((p) => !p);
          }}
          speed={playSpeed}
          onSpeedChange={setPlaySpeed}
          offenseType={offenseType}
          offenseOptions={offenseOptions}
          onOffenseTypeChange={setOffenseType}
        />
      </div>

      {/* Side panel */}
      <MapPanel
        isOpen={panelOpen}
        onClose={() => setPanelOpen(false)}
        title={panelTitle}
        cases={panelCases(selection, incidents)}
        isLoading={false}
        h3Index={panelH3}
        riskScore={panelRisk}
        sampleSize={panelSample}
      />

      {/* Loading overlays */}
      {(zonesQuery.isLoading || incidentsQuery.isLoading) && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 bg-background/90 backdrop-blur-sm px-4 py-1.5 rounded-full text-xs text-muted-foreground border shadow-sm">
          Loading map data…
        </div>
      )}
    </div>
  );
}