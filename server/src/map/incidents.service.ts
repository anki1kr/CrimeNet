/**
 * Located incidents for the map: one point per case that records coordinates, limited to
 * the cases the caller may open.
 */
import prisma from '../lib/db.js';
import type { Prisma } from '../generated/prisma/client.js';
import { buildCaseScope, type CaseUser } from '../auth/case-access.service.js';
import { decoyIds, notDecoy } from '../dlp/tripwire-scope.js';

/** More points than the map can usefully draw; the newest are kept. */
export const INCIDENT_LIMIT = 2000;

export interface IncidentFilters {
  from?: Date;
  to?: Date;
  offenseType?: string;
  policeStationId?: string;
}

export interface MapIncident {
  id: string;
  caseId: string;
  caseNumber: string;
  offenseType: string;
  status: string;
  lat: number;
  lng: number;
  occurredAt: string;
}

export async function listIncidents(user: CaseUser, filters: IncidentFilters): Promise<MapIncident[]> {
  const scope: Prisma.CaseWhereInput = await buildCaseScope(user);
  const { from, to, offenseType, policeStationId } = filters;
  const decoys = await decoyIds('CASE');
  const rows = await prisma.case.findMany({
    // The scope is a separate AND term so that no filter can widen it.
    where: {
      AND: [
        scope,
        {
          latitude: { not: null },
          longitude: { not: null },
          occurredAt: { gte: from, lte: to },
          offenseType,
          policeStationId,
        },
        notDecoy(decoys),
      ],
    },
    select: {
      id: true, firNumber: true, firYear: true, offenseType: true, status: true,
      latitude: true, longitude: true, occurredAt: true,
    },
    orderBy: { occurredAt: 'desc' },
    take: INCIDENT_LIMIT,
  });

  return rows.flatMap((row) =>
    row.latitude === null || row.longitude === null
      ? []
      : [{
          id: row.id,
          caseId: row.id,
          caseNumber: `${row.firNumber}/${row.firYear}`,
          offenseType: row.offenseType,
          status: row.status,
          lat: row.latitude,
          lng: row.longitude,
          occurredAt: row.occurredAt.toISOString(),
        }],
  );
}
