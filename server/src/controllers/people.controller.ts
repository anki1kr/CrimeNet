import type { Request, Response } from 'express';
import { AppResponse } from '../types/app-response.js';
import { AppError } from '../types/app-error.js';
import { buildCaseScope } from '../auth/case-access.service.js';
import { sessionUser } from '../auth/session-user.js';
import { logAuditAction } from '../audit/audit.service.js';
import { listPeopleQuerySchema, personParamsSchema } from '../people/people.schemas.js';
import { listPeople } from '../people/people.list.js';
import { getProfile } from '../people/people.profile.js';

/** People unmasked through /api/unmask, read the same way the response mask reads them. */
function unmaskedIds(req: Request): string[] {
  const ids = (req.session as unknown as { unmaskedPersonIds?: unknown } | undefined)?.unmaskedPersonIds;
  return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : [];
}

export async function getPeople(req: Request, res: Response): Promise<void> {
  const user = sessionUser(req);
  const query = listPeopleQuerySchema.parse(req.query);
  const scope = await buildCaseScope(user);
  AppResponse.ok(res, 'People retrieved', await listPeople(scope, query, unmaskedIds(req)));
}

export async function getPersonProfile(req: Request, res: Response): Promise<void> {
  const user = sessionUser(req);
  const { id } = personParamsSchema.parse(req.params);
  const scope = await buildCaseScope(user);
  const result = await getProfile(id, scope, unmaskedIds(req));

  if (result.kind === 'denied') {
    await logAuditAction({
      userId: user.id,
      action: 'PERMISSION_DENIED',
      outcome: 'DENIED',
      resourceType: 'person',
      resourceId: id,
      metadata: { attempted: 'read' },
    });
  }
  // The same answer for "no such person" and "not yours": existence is not disclosed.
  if (result.kind !== 'ok') throw AppError.notFound(404, 'Person not found');

  AppResponse.ok(res, 'Person profile retrieved', result.profile);
}
