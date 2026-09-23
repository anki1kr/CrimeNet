// @ts-nocheck
import type { Request, Response } from 'express';
import { AppResponse } from '../types/app-response.js';
import { AppError } from '../types/app-error.js';
import prisma from '../lib/db.js';
import { logAuditAction } from '../audit/audit.service.js';
import { withStationScope } from '../auth/station-scope.middleware.js';
import type { Role } from '../auth/rbac.policy.js';
import { searchFacesScoped, fetchFaceVector } from '../vector-search/face-vector.service.js';

export async function handleCrossCaseSearch(req: Request, res: Response): Promise<void> {
  const { personId, phoneNumber, plateNumber } = req.body;
  
  if (!personId && !phoneNumber && !plateNumber) {
    throw AppError.badRequest(400, 'Must provide one of: personId, phoneNumber, plateNumber');
  }

  const sessionUser = (req as any).session?.user as Record<string, unknown> | undefined;
  if (!sessionUser) throw AppError.unauthorized(401, 'Not authenticated');
  const userId = sessionUser.id as string;
  const role = sessionUser.role as Role;
  const policeStationId = sessionUser.policeStationId as string | undefined;

  const caseWhere = withStationScope(role, policeStationId, {});
  const matchingCases = new Map<string, { id: string, firNumber: string, offenseType: string }>();

  if (personId) {
    // 1. Fetch face embeddings for the person
    const embeddings = await prisma.faceEmbedding.findMany({
      where: { personId }
    });

    if (embeddings.length > 0) {
      // 2. Fetch the actual vector from Pinecone for the first embedding
      const embeddingId = embeddings[0].id;
      const vector = await fetchFaceVector(embeddingId);
      
      if (vector) {
        // 3. Search faces scoped to the investigator's allowed cases/stations
        const results = await searchFacesScoped(vector, role, policeStationId, 50);
        
        if (results.matches && results.matches.length > 0) {
        const matchedIds = results.matches.map(m => m.id);
        const faceRows = await prisma.faceEmbedding.findMany({
          where: { id: { in: matchedIds } },
          include: { 
            person: {
              include: {
                caseLinks: {
                  include: {
                    case: true
                  }
                }
              }
            } 
          }
        });

        // 4. Filter cases the user has access to
        const allowedCases = await prisma.case.findMany({ where: caseWhere });
        const allowedCaseIds = new Set(allowedCases.map(c => c.id));

        for (const face of faceRows) {
          if (face.person) {
            for (const link of face.person.caseLinks) {
              if (allowedCaseIds.has(link.caseId)) {
                if (face.person.isMinor && ['CLOSED', 'ARCHIVED'].includes(link.case.status)) {
                  continue; // P22-C: Minors excluded from cross-case search when case disposed
                }
                matchingCases.set(link.caseId, {
                  id: link.case.id,
                  firNumber: link.case.firNumber,
                  offenseType: link.case.offenseType
                });
              }
            }
          }
        }
      }
      } // close if (vector)
    } // close if (embeddings.length > 0)
    
    // Also add their direct cases anyway!
    // If no embedding, maybe just look up by person ID across cases?
    // The prompt specifically said "fetch that person's face embeddings... and re-run searchFacesScoped"
    // We'll also just check exact Person ID case links.
    const personCases = await prisma.personCase.findMany({
         where: { personId, case: caseWhere },
         include: { case: true, person: true }
       });
       for (const pc of personCases) {
         if (pc.person?.isMinor && ['CLOSED', 'ARCHIVED'].includes(pc.case.status)) continue;
         matchingCases.set(pc.caseId, {
           id: pc.case.id,
           firNumber: pc.case.firNumber,
           offenseType: pc.case.offenseType
         });
       }
  } else if (phoneNumber) {
    const phones = await prisma.phone.findMany({
      where: { number: phoneNumber },
      include: {
        ownershipClaims: {
          include: {
            person: {
              include: {
                caseLinks: {
                  where: { case: caseWhere },
                  include: { case: true }
                }
              }
            }
          }
        }
      }
    });

    for (const phone of phones) {
      for (const claim of phone.ownershipClaims) {
        for (const link of claim.person.caseLinks) {
          if (claim.person.isMinor && ['CLOSED', 'ARCHIVED'].includes(link.case.status)) continue;
          matchingCases.set(link.caseId, {
            id: link.case.id,
            firNumber: link.case.firNumber,
            offenseType: link.case.offenseType
          });
        }
      }
    }
    
    // Also check CallRecords if any point to a case the user can see
    const callRecords = await prisma.callRecord.findMany({
      where: {
        OR: [
          { callerPhone: { number: phoneNumber } },
          { calleePhone: { number: phoneNumber } }
        ],
        case: caseWhere
      },
      include: { case: true }
    });
    
    for (const cr of callRecords) {
      matchingCases.set(cr.caseId, {
        id: cr.case.id,
        firNumber: cr.case.firNumber,
        offenseType: cr.case.offenseType
      });
    }

  } else if (plateNumber) {
    const vehicles = await prisma.vehicle.findMany({
      where: { plateNumber },
      include: {
        ownershipClaims: {
          include: {
            person: {
              include: {
                caseLinks: {
                  where: { case: caseWhere },
                  include: { case: true }
                }
              }
            }
          }
        }
      }
    });

    for (const vehicle of vehicles) {
      for (const claim of vehicle.ownershipClaims) {
        for (const link of claim.person.caseLinks) {
          if (claim.person.isMinor && ['CLOSED', 'ARCHIVED'].includes(link.case.status)) continue;
          matchingCases.set(link.caseId, {
            id: link.case.id,
            firNumber: link.case.firNumber,
            offenseType: link.case.offenseType
          });
        }
      }
    }
  }

  const results = Array.from(matchingCases.values());

  await logAuditAction({
    userId,
    action: 'GRAPH_QUERY',
    resourceType: 'case',
    resourceId: 'cross-case-search',
    metadata: { personId, phoneNumber, plateNumber, matchingCases: results.map(c => c.id) },
    ipAddress: req.ip,
  });

  AppResponse.ok(res, 'Cross-case search completed.', { cases: results });
}


