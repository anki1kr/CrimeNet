/**
 * Builds deck.gl layers from map data.
 * Returns an array of Layer objects for use with MapboxOverlay.
 */

import { useMemo } from 'react';
import { H3HexagonLayer } from '@deck.gl/geo-layers';
import { ScatterplotLayer, GeoJsonLayer } from '@deck.gl/layers';
import { HeatmapLayer } from '@deck.gl/aggregation-layers';
import { TripsLayer } from '@deck.gl/geo-layers';
import type { CrimeZoneScore, MapIncident, LocationTrail } from './use-map-data';
import type { ColorRamp } from '../lib/color-ramp';

export interface LayerVisibility {
  'h3-risk': boolean;
  'incidents': boolean;
  'jurisdiction': boolean;
  'heatmap': boolean;
  'trails': boolean;
  'tower-sectors': boolean;
  'hotspots': boolean;
}

export interface LayerOpacity {
  'h3-risk': number;
  'incidents': number;
  'heatmap': number;
  'trails': number;
}

interface UseMapLayersParams {
  zones: CrimeZoneScore[];
  incidents: MapIncident[];
  trails: LocationTrail[];
  jurisdictionGeoJson: GeoJSON.FeatureCollection | null;
  colorRamp: ColorRamp;
  visibility: LayerVisibility;
  opacity: LayerOpacity;
  is3D: boolean;
  currentTime: number; // Unix ms timestamp for TripsLayer animation
  onHexClick?: (h3Index: string, riskScore: number, sampleSize: number | undefined) => void;
  onIncidentClick?: (incident: MapIncident) => void;
  onClusterClick?: (incidents: MapIncident[], coordinate: [number, number]) => void;
}

export function useMapLayers({
  zones,
  incidents,
  trails,
  jurisdictionGeoJson,
  colorRamp,
  visibility,
  opacity,
  is3D,
  currentTime,
  onHexClick,
  onIncidentClick,
}: UseMapLayersParams) {
  return useMemo(() => {
    const layers: any[] = [];

    // H3 Hexagon Risk Layer
    if (visibility['h3-risk'] && zones.length > 0) {
      layers.push(
        new H3HexagonLayer({
          id: 'h3-risk',
          data: zones,
          pickable: true,
          wireframe: false,
          filled: true,
          extruded: is3D,
          elevationScale: is3D ? 5000 : 0,
          getHexagon: (d: CrimeZoneScore) => d.h3Index,
          getFillColor: (d: CrimeZoneScore) => {
            const color = colorRamp.getColor(d.riskScore);
            return [color[0], color[1], color[2], Math.round(color[3] * opacity['h3-risk'])];
          },
          getElevation: (d: CrimeZoneScore) => (is3D ? d.riskScore * 10000 : 0),
          updateTriggers: {
            getFillColor: [colorRamp.breaks, opacity['h3-risk']],
            getElevation: [is3D],
          },
          onClick: (info: any) => {
            if (info.object && onHexClick) {
              onHexClick(
                info.object.h3Index,
                info.object.riskScore,
                info.object.sampleSize,
              );
            }
          },
        }),
      );
    }

    // Incident Point Layer with clustering approximation via ScatterplotLayer
    if (visibility['incidents'] && incidents.length > 0) {
      layers.push(
        new ScatterplotLayer<MapIncident>({
          id: 'incidents',
          data: incidents,
          pickable: true,
          stroked: true,
          filled: true,
          radiusMinPixels: 4,
          radiusMaxPixels: 12,
          getPosition: (d: MapIncident) => [d.lng, d.lat, 0],
          getRadius: 50,
          getFillColor: [249, 115, 22, Math.round(255 * opacity['incidents'])],
          getLineColor: [180, 70, 10, 180],
          lineWidthMinPixels: 1,
          onClick: (info: any) => {
            if (info.object && onIncidentClick) {
              onIncidentClick(info.object);
            }
          },
          updateTriggers: { getFillColor: [opacity['incidents']] },
        }),
      );
    }

    // Density Heatmap
    if (visibility['heatmap'] && incidents.length > 0) {
      layers.push(
        new HeatmapLayer<MapIncident>({
          id: 'heatmap',
          data: incidents,
          pickable: false,
          getPosition: (d: MapIncident) => [d.lng, d.lat],
          getWeight: () => 1,
          radiusPixels: 40,
          intensity: opacity['heatmap'],
          threshold: 0.1,
        }),
      );
    }

    // Jurisdiction Boundary Layer
    if (visibility['jurisdiction'] && jurisdictionGeoJson) {
      layers.push(
        new GeoJsonLayer({
          id: 'jurisdiction',
          data: jurisdictionGeoJson,
          pickable: false,
          stroked: true,
          filled: false,
          lineWidthMinPixels: 2,
          getLineColor: [99, 179, 237, 200], // cyan-ish boundary
          getDashArray: [8, 4],
          dashJustified: true,
        }),
      );
    }

    // Movement Trails (TripsLayer) — P21 locationTrail
    if (visibility['trails'] && trails.length > 0) {
      const tripsData = trails.map((trail) => ({
        waypoints: trail.path.map((coord, i) => ({
          coordinates: [coord[0], coord[1], 0],
          timestamp: trail.timestamps[i] ?? 0,
        })),
      }));

      layers.push(
        new TripsLayer({
          id: 'trails',
          data: tripsData,
          getPath: (d: any) => d.waypoints.map((w: any) => w.coordinates),
          getTimestamps: (d: any) => d.waypoints.map((w: any) => w.timestamp),
          getColor: [99, 232, 199, Math.round(255 * opacity['trails'])], // teal trail
          opacity: opacity['trails'],
          widthMinPixels: 2,
          currentTime,
          trailLength: 3_600_000, // 1 hour trail
          updateTriggers: { getColor: [opacity['trails']], currentTime: [currentTime] },
        }),
      );
    }

    return layers;
  }, [
    zones,
    incidents,
    trails,
    jurisdictionGeoJson,
    colorRamp,
    visibility,
    opacity,
    is3D,
    currentTime,
    onHexClick,
    onIncidentClick,
  ]);
}
