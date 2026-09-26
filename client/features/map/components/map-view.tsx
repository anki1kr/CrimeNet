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
import { registerPMTilesProtocol } from '../lib/pmtiles-protocol';
import { getMapStyle } from '../lib/map-style';
import { computeColorRamp } from '../lib/color-ramp';
import { useMapZones, useMapIncidents, useJurisdictionBoundaries, useLocationTrails } from '../hooks/use-map-data';
import { useMapLayers } from '../hooks/use-map-layers';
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
  'jurisdiction': true,
  'heatmap': false,
  'trails': false,
  'tower-sectors': false,
  'hotspots': false,
};

const DEFAULT_OPACITY: LayerOpacity = {
  'h3-risk': 0.85,
  'incidents': 0.9,
  'heatmap': 0.6,
  'trails': 0.8,
};

// ── Component ──────────────────────────────────────────────────────────────

export function MapView() {
  const mapContainer = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const overlayRef = useRef<MapboxOverlay | null>(null);
  const animFrameRef = useRef<number | null>(null);

  const [webGLAvailable] = useState(detectWebGL);
  const [mapReady, setMapReady] = useState(false);
  const [coordinate, setCoordinate] = useState<[number, number] | undefined>();

  // Layer state
  const [visibility, setVisibility] = useState<LayerVisibility>(DEFAULT_VISIBILITY);
  const [opacity, setOpacity] = useState<LayerOpacity>(DEFAULT_OPACITY);
  const [is3D, setIs3D] = useState(false);
  const [theme, setTheme] = useState<MapTheme>(MAP_STYLE_NAME);

  // Time controls
  const [timeRange, setTimeRange] = useState(DEFAULT_TIME_RANGE);
  const [currentTime, setCurrentTime] = useState<Date>(new Date());
  const [isPlaying, setIsPlaying] = useState(false);
  const [playSpeed, setPlaySpeed] = useState(1);
  const [offenseType, setOffenseType] = useState('');
  const [jurisdictionId, setJurisdictionId] = useState('');

  // Panel state
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelTitle, setPanelTitle] = useState('');
  const [panelH3, setPanelH3] = useState<string | undefined>();
  const [panelRisk, setPanelRisk] = useState<number | undefined>();
  const [panelSample, setPanelSample] = useState<number | undefined>();

  // Toolbar state
  const [drawMode, setDrawMode] = useState<'none' | 'polygon' | 'circle'>('none');
  const [isMeasuring, setIsMeasuring] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Data queries
  const zonesQuery = useMapZones({
    offenseType: offenseType || undefined,
    jurisdictionId: jurisdictionId || undefined,
    windowDays: 30,
  });
  const incidentsQuery = useMapIncidents(timeRange, {
    offenseType: offenseType || undefined,
    jurisdictionId: jurisdictionId || undefined,
  });
  const jurisdictionQuery = useJurisdictionBoundaries();
  const trailsQuery = useLocationTrails([], timeRange); // caseIds populated after panel selection

  const zones = React.useMemo(() => zonesQuery.data ?? [], [zonesQuery.data]);
  const incidents = React.useMemo(() => incidentsQuery.data ?? [], [incidentsQuery.data]);
  const trails = React.useMemo(() => trailsQuery.data ?? [], [trailsQuery.data]);
  const jurisdictionGeoJson = jurisdictionQuery.data ?? null;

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
      setPanelOpen(true);
    },
    [],
  );

  const handleIncidentClick = useCallback((incident: any) => {
    setPanelTitle(`Incident: ${incident.offenseType}`);
    setPanelH3(undefined);
    setPanelRisk(undefined);
    setPanelSample(undefined);
    setPanelOpen(true);
  }, []);

  // deck.gl layers
  const layers = useMapLayers({
    zones,
    incidents,
    trails,
    jurisdictionGeoJson: jurisdictionGeoJson as GeoJSON.FeatureCollection | null,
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
      style: getMapStyle(MAP_TILES_URL, theme),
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
      const overlay = new MapboxOverlay({ layers: [] });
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

  // Sync layers to overlay
  useEffect(() => {
    if (overlayRef.current) {
      overlayRef.current.setProps({ layers });
    }
  }, [layers]);

  // Swap style on theme change
  useEffect(() => {
    if (mapReady && mapRef.current) {
      mapRef.current.setStyle(getMapStyle(MAP_TILES_URL, theme));
    }
  }, [theme, mapReady]);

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

  // Snapshot export
  const handleExportSnapshot = useCallback(async () => {
    if (!mapRef.current) return;
    setIsExporting(true);
    try {
      const canvas = mapRef.current.getCanvas();
      const dataUrl = canvas.toDataURL('image/png');

      // SHA-256 of canvas pixel data
      const blob = await fetch(dataUrl).then((r) => r.blob());
      const buffer = await blob.arrayBuffer();
      const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      const hashHex = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');

      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `crimenet-map-${Date.now()}.png`;
      link.click();

      // Audit the export — fire-and-forget POST
      fetch('/api/audit/snapshot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sha256: hashHex, exportedAt: new Date().toISOString() }),
      }).catch(() => { /* non-critical */ });
    } finally {
      setIsExporting(false);
    }
  }, []);

  const handleFitToJurisdiction = useCallback(() => {
    if (!mapRef.current || !jurisdictionGeoJson) return;
    const bounds = new maplibregl.LngLatBounds();
    (jurisdictionGeoJson as GeoJSON.FeatureCollection).features.forEach((f) => {
      if (f.geometry.type === 'Polygon') {
        (f.geometry.coordinates as number[][][]).forEach((ring) =>
          ring.forEach(([lng, lat]) => bounds.extend([lng, lat])),
        );
      }
    });
    if (!bounds.isEmpty()) {
      mapRef.current.fitBounds(bounds, { padding: 40, duration: 800 });
    }
  }, [jurisdictionGeoJson]);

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
      <div ref={mapContainer} className="absolute inset-0" data-testid="map-canvas" />

      {/* Layer Manager (left side, overlaid) */}
      <div className="absolute left-0 top-0 bottom-20 z-10 flex items-start pointer-events-none">
        <div className="pointer-events-auto m-2 mt-14">
          <LayerManager
            layers={[
              { id: 'h3-risk', label: 'H3 Risk Cells', visible: visibility['h3-risk'], opacity: opacity['h3-risk'], icon: null },
              { id: 'incidents', label: 'Incidents', visible: visibility['incidents'], opacity: opacity['incidents'], icon: null },
              { id: 'jurisdiction', label: 'Jurisdiction', visible: visibility['jurisdiction'], opacity: 1, icon: null },
              { id: 'heatmap', label: 'Density Heatmap', visible: visibility['heatmap'], opacity: opacity['heatmap'], icon: null },
              { id: 'trails', label: 'Movement Trails', visible: visibility['trails'], opacity: opacity['trails'], icon: null },
              { id: 'tower-sectors', label: 'Tower Sectors', visible: visibility['tower-sectors'], opacity: 1, icon: null },
              { id: 'hotspots', label: 'Hotspots', visible: visibility['hotspots'], opacity: 1, icon: null },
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
          drawMode={drawMode}
          onDrawModeChange={setDrawMode}
          onMeasureToggle={() => setIsMeasuring((p) => !p)}
          isMeasuring={isMeasuring}
          onFitToJurisdiction={handleFitToJurisdiction}
          onExportSnapshot={handleExportSnapshot}
          isExporting={isExporting}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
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
          onRangeChange={setTimeRange}
          currentTime={currentTime}
          onTimeChange={setCurrentTime}
          isPlaying={isPlaying}
          onPlayPause={() => setIsPlaying((p) => !p)}
          speed={playSpeed}
          onSpeedChange={setPlaySpeed}
          offenseType={offenseType}
          onOffenseTypeChange={setOffenseType}
          jurisdictionId={jurisdictionId}
          onJurisdictionIdChange={setJurisdictionId}
        />
      </div>

      {/* Side panel */}
      <MapPanel
        isOpen={panelOpen}
        onClose={() => setPanelOpen(false)}
        title={panelTitle}
        cases={[]}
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