/**
 * InvitedUser controller — POST and GET handlers for /api/invited-users.
 *
 * ADMIN-only. requirePermission("userManagement", ...) is applied in the
 * route file, not here.
 *
 * Pattern rules (PATTERNS.md §3):
 *   - Plain async functions — no asyncHandler wrapper.
 *   - Use schema.parse() — ZodError propagates via asyncHandler in the route.
 *   - Use AppError static factories for domain errors.
 *   - Use AppResponse static methods for success responses.
 */

import type { Request, Response } from 'express';
import { AppError } from '../types/app-error.js';
import { AppResponse } from '../types/app-response.js';
import { createInvitedUserBodySchema } from '../validations/invited-user.validation.js';
import {
  createInvitedUser,
  listInvitedUsers,
} from '../repositories/invited-user.repository.js';

// ── GET /api/invited-users ────────────────────────────────────────────────────

export async function getInvitedUsers(_req: Request, res: Response): Promise<void> {
  const invites = await listInvitedUsers();
  AppResponse.ok(res, 'Invited users fetched.', invites);
}

// ── POST /api/invited-users ───────────────────────────────────────────────────

export async function createInvite(req: Request, res: Response): Promise<void> {
  const body = createInvitedUserBodySchema.parse(req.body);
  const invitedById = req.session.user.id;

  if (!invitedById) {
    throw AppError.unauthorized(401, 'No authenticated user found in session.');
  }

  const invite = await createInvitedUser({
    email: body.email,
    role: body.role,
    policeStationId: body.policeStationId ?? null,
    invitedById,
  });

  AppResponse.created(res, 'Invite created successfully.', invite);
}
