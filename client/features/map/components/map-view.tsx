'use client';

import { useMemo, useEffect } from 'react';
import { APIProvider, Map, useMap } from '@vis.gl/react-google-maps';
import { H3HexagonLayer } from '@deck.gl/geo-layers';
import { GoogleMapsOverlay } from '@deck.gl/google-maps';
import { useMapZones } from '../hooks/use-map-zones';

const MAP_CENTER = { lat: 28.6139, lng: 77.2090 }; // Default: New Delhi
const MAP_ZOOM = 11;

// Base Map overlay component to integrate deck.gl with react-google-maps
function DeckGLOverlay({ layers }: { layers: any[] }) {
  const map = useMap();
  const overlay = useMemo(() => new GoogleMapsOverlay({ layers: [] }), []);

  useEffect(() => {
    if (!map) return;
    overlay.setMap(map);
    return () => overlay.setMap(null);
  }, [map, overlay]);
  
  useEffect(() => {
    overlay.setProps({ layers });
  }, [layers, overlay]);

  return null;
}

export function MapView() {
  const { data: zonesRes, isLoading } = useMapZones();
  
  // Default to green if we can't match, though the backend shouldn't send anything else.
  const getColor = (band: string): [number, number, number, number] => {
    switch (band) {
      case 'RED': return [239, 68, 68, 160]; // Tailwind red-500 with opacity
      case 'AMBER': return [245, 158, 11, 160]; // Tailwind amber-500
      case 'GREEN': return [34, 197, 94, 160]; // Tailwind green-500
      default: return [156, 163, 175, 100]; // Gray fallback
    }
  };

  const layers = [
    new H3HexagonLayer({
      id: 'h3-hexagon-layer',
      data: zonesRes?.data || [],
      pickable: true,
      wireframe: false,
      filled: true,
      extruded: false,
      getHexagon: (d: any) => d.h3Index,
      getFillColor: (d: any) => getColor(d.band),
      getElevation: () => 0,
    })
  ];

  if (!process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY) {
    return (
      <div className="flex h-full w-full items-center justify-center p-8 text-center text-muted-foreground border rounded-lg bg-muted/20">
        <p>Google Maps API Key missing in environment variables. Please set NEXT_PUBLIC_GOOGLE_MAPS_API_KEY in .env.local.</p>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full rounded-md overflow-hidden border">
      <APIProvider apiKey={process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY}>
        <Map
          defaultCenter={MAP_CENTER}
          defaultZoom={MAP_ZOOM}
          mapId="crimenet-map-1"
          disableDefaultUI={false}
          gestureHandling="greedy"
        >
          <DeckGLOverlay layers={layers} />
        </Map>
      </APIProvider>
      
      {isLoading && (
        <div className="absolute top-4 right-4 bg-background/80 backdrop-blur-sm p-2 px-4 rounded-full shadow-sm text-sm">
          Loading zone data...
        </div>
      )}
      
      <div className="absolute bottom-6 left-6 bg-background/90 backdrop-blur-sm p-4 rounded-lg shadow-lg border text-sm w-48">
        <h4 className="font-semibold mb-2">Risk Zones</h4>
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded-sm bg-red-500/60" />
            <span>High Risk (&gt;0.66)</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded-sm bg-amber-500/60" />
            <span>Moderate Risk</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded-sm bg-green-500/60" />
            <span>Low Risk (&lt;0.33)</span>
          </div>
        </div>
      </div>
    </div>
  );
}
