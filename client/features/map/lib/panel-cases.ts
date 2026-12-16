/** Which cases the side panel lists for what was picked on the map. */
import { getResolution, latLngToCell } from 'h3-js';
import { humanise } from '@/features/cases/lib/format';
import type { MapPanelCase } from '../components/map-panel';
import type { MapIncident } from '../hooks/use-map-data';

export type MapSelection = { kind: 'point'; lat: number; lng: number } | { kind: 'cell'; h3Index: string };

/**
 * A point lists every case recorded at that spot, since only the top dot can be clicked.
 * A cell lists the incidents drawn inside it.
 */
export function panelCases(selection: MapSelection | null, incidents: MapIncident[]): MapPanelCase[] {
  if (!selection) return [];
  const picked =
    selection.kind === 'point'
      ? incidents.filter((i) => i.lat === selection.lat && i.lng === selection.lng)
      : incidents.filter((i) => latLngToCell(i.lat, i.lng, getResolution(selection.h3Index)) === selection.h3Index);
  return picked.map((incident) => ({
    id: incident.caseId,
    title: incident.caseNumber ? `Case ${incident.caseNumber}` : 'Open case',
    offenseType: incident.offenseType,
    status: incident.status ? humanise(incident.status) : '',
    occurredAt: incident.occurredAt,
  }));
}
