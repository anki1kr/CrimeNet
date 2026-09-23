/**
 * X1 Approver Policy Engine.
 *
 * resolveApprovers(request) returns the set of user IDs who must approve
 * a given access request. Rules:
 *
 * - Same station: case OWNER + CO_INVESTIGATORS of the linked case
 * - Cross station: ORIGINATING station's SUPERVISOR set
 * - Always exclude the requester
 * - When EXCLUDE_REQUESTER_CHAIN=true: also exclude the requester's supervisors
 * - RESTRICTED evidence or DOWNLOAD of SENSITIVE evidence: needs 2 approvers
 *   (at least one SUPERVISOR)
 * - Requester with open insider alert: 2 approvers (alert hidden from approvers)
 */
import prisma from '../lib/db.js';
import { env } from '../env.js';

export interface ApproverResolution {
  approverIds: string[];
  requireTwoApprovers: boolean;
  reason: string;
}

/**
 * Resolve who can approve this access request.
 * Technically enforces separation of requester from approver.
 */
export async function resolveApprovers(
  requestId: string,
): Promise<ApproverResolution> {
  const request = await prisma.accessRequest.findUniqueOrThrow({
    where: { id: requestId },
    include: {
      items: {
        include: {
          evidenceFile: {
            select: {
              caseId: true,
              case: {
                select: {
                  classification: true,
                  policeStationId: true,
                  policeStation: { select: { id: true } },
                },
              },
            },
          },
        },
      },
      requester: {
        select: { id: true, policeStationId: true, role: true },
      },
      linkedCase: {
        select: { policeStationId: true },
      },
    },
  });

  const { requester, linkedCase, items } = request;

  // Collect originating station IDs (may be multiple files from different stations)
  const originatingStationIds = new Set(
    items.map(i => i.evidenceFile.case?.policeStationId).filter(Boolean) as string[]
  );

  // Are any of the files RESTRICTED?
  const hasRestricted = items.some(i => i.evidenceFile.case?.classification === 'RESTRICTED');

  // Are any of the items requesting DOWNLOAD of SENSITIVE evidence?
  const hasDownloadSensitive = items.some(
    i => i.requestedLevel === 'DOWNLOAD' && i.evidenceFile.case?.classification === 'SENSITIVE'
  );

  // Check for open insider alert on the requester (hidden from approvers)
  const hasOpenAlert = await prisma.securityAlert.findFirst({
    where: { userId: requester.id, status: 'OPEN' },
    select: { id: true },
  }).then(r => r !== null);

  const requireTwoApprovers = hasRestricted || hasDownloadSensitive || hasOpenAlert;

  // Chain to exclude when EXCLUDE_REQUESTER_CHAIN=true
  const excludedIds = new Set<string>([requester.id]);
  if (env.EXCLUDE_REQUESTER_CHAIN) {
    const chain = await buildReportingChain(requester.id);
    chain.forEach(id => excludedIds.add(id));
  }

  const isSameStation = linkedCase.policeStationId !== null &&
    [...originatingStationIds].every(sid => sid === linkedCase.policeStationId);

  let candidateIds: string[] = [];

  if (isSameStation) {
    // Case OWNER and CO_INVESTIGATORS of linked case
    const assignments = await prisma.caseAssignment.findMany({
      where: {
        caseId: request.linkedCaseId,
        revokedAt: null,
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        role: { in: ['OWNER', 'CO_INVESTIGATOR'] },
      },
      select: { userId: true, user: { select: { role: true } } },
    });
    candidateIds = assignments.map(a => a.userId);
  } else {
    // Cross-station: originating station SUPERVISOR set
    for (const stationId of originatingStationIds) {
      const supervisors = await prisma.user.findMany({
        where: { policeStationId: stationId, role: 'SUPERVISOR', banned: false },
        select: { id: true },
      });
      supervisors.forEach(s => candidateIds.push(s.id));
    }
  }

  // Remove excluded (requester + chain)
  const approverIds = [...new Set(candidateIds)].filter(id => !excludedIds.has(id));

  // For two-approver paths, verify at least one SUPERVISOR is in the set
  if (requireTwoApprovers) {
    const supervisorCount = await prisma.user.count({
      where: { id: { in: approverIds }, role: 'SUPERVISOR' },
    });
    if (supervisorCount < 1 && approverIds.length > 0) {
      // Escalate: add station supervisors from all originating stations
      for (const stationId of originatingStationIds) {
        const sups = await prisma.user.findMany({
          where: { policeStationId: stationId, role: 'SUPERVISOR', banned: false },
          select: { id: true },
        });
        sups.forEach(s => {
          if (!excludedIds.has(s.id)) approverIds.push(s.id);
        });
      }
    }
  }

  const reason = isSameStation
    ? 'same-station: case owner and co-investigators'
    : 'cross-station: originating station supervisors';

  return {
    approverIds: [...new Set(approverIds)],
    requireTwoApprovers,
    reason,
  };
}

/** Traverse supervisor relationships upward to build exclusion chain. */
export async function buildReportingChain(userId: string, depth = 0): Promise<string[]> {
  if (depth > 5) return []; // safety cap
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { policeStationId: true },
  });
  if (!user?.policeStationId) return [];

  // The direct supervisors are all SUPERVISOR users at the same station
  const supervisors = await prisma.user.findMany({
    where: { policeStationId: user.policeStationId, role: 'SUPERVISOR' },
    select: { id: true },
  });
  return supervisors.map(s => s.id);
}
