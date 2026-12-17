import React from 'react';
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { latLngToCell } from 'h3-js';
import { MapView } from '@/features/map/components/map-view';
import { panelCases } from '@/features/map/lib/panel-cases';

const spy = vi.hoisted(() => ({
  click: null as null | ((incident: unknown) => void),
}));
const incident = {
  id: 'c1', caseId: 'c1', caseNumber: '7/2026', offenseType: 'VEHICLE_THEFT', status: 'OPEN',
  lat: 28.7, lng: 77.1, occurredAt: new Date(Date.now() - 86_400_000).toISOString(),
};

vi.mock('maplibre-gl', () => {
  class Stub {
    on() {}
    addControl() {}
    remove() {}
  }
  return { setWorkerUrl: vi.fn(), Map: Stub, AttributionControl: Stub, NavigationControl: Stub, ScaleControl: Stub, LngLatBounds: Stub };
});
vi.mock('maplibre-gl/dist/maplibre-gl.css', () => ({}));
vi.mock('@deck.gl/mapbox', () => ({ MapboxOverlay: class {} }));
vi.mock('@/features/map/lib/pmtiles-protocol', () => ({ registerPMTilesProtocol: vi.fn() }));
vi.mock('@/features/map/lib/map-style', () => ({ getMapStyle: vi.fn(), getPlainStyle: vi.fn(), hasBasemap: async () => true }));
vi.mock('@/features/map/hooks/use-map-layers', () => ({
  useMapLayers: ({ onIncidentClick }: { onIncidentClick: (incident: unknown) => void }) => {
    spy.click = onIncidentClick;
    return [];
  },
}));
vi.mock('@/features/map/hooks/use-map-data', () => ({
  useMapZones: () => ({ data: [], isLoading: false }),
  useMapIncidents: () => ({ data: [incident], isLoading: false }),
}));

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as never);
});
afterEach(() => vi.restoreAllMocks());

describe('picking an incident on the map', () => {
  it('lists its case with a link to it', async () => {
    render(<MapView />);
    act(() => spy.click!(incident));
    const link = await screen.findByRole('link', { name: /Case 7\/2026/ }, { timeout: 5000 });
    expect(link).toHaveAttribute('href', '/cases/c1');
    expect(screen.getByText('Incident: vehicle theft')).toBeInTheDocument();
  }, 20000);

  it('lists the incidents drawn inside a picked cell and no others', () => {
    const h3Index = latLngToCell(28.7, 77.1, 8);
    const elsewhere = { ...incident, id: 'c2', caseId: 'c2', lat: 19.07, lng: 72.87 };
    expect(panelCases({ kind: 'cell', h3Index }, [incident, elsewhere]).map((c) => c.id)).toEqual(['c1']);
    expect(panelCases(null, [incident])).toEqual([]);
  });
});
