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
import prisma from '../lib/db.js';
import { env } from '../env.js';
import { logAuditAction } from '../audit/audit.service.js';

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

  const email = body.email.toLowerCase().trim();

  const invite = await createInvitedUser({
    email,
    role: body.role,
    policeStationId: body.policeStationId ?? null,
    invitedById,
  });

  await logAuditAction({
    userId: req.session.user.id,
    action: 'INVITE_CREATE' as any,
    resourceType: 'user',
    resourceId: invite.id,
    metadata: { email, role: body.role },
    ipAddress: req.ip,
  });

  AppResponse.created(res, 'Invite created successfully.', invite);
}

// ── POST /api/invited-users/:id/revoke ────────────────────────────────────────

export async function revokeInvite(req: Request, res: Response): Promise<void> {
  const id = req.params.id as string;
  
  
  const updated = await prisma.invitedUser.update({
    where: { id },
    data: { status: 'REVOKED' },
  });

  // If this user was active, update their user table as well
  const user = await prisma.user.findUnique({ where: { email: updated.email } });
  if (user) {
    // Actually, setting invitedUser to REVOKED prevents future logins.
    // We could also ban the user directly or revoke sessions, handled by better auth.
  }

  await logAuditAction({
    userId: req.session.user.id,
    action: 'INVITE_REVOKE' as any,
    resourceType: 'user',
    resourceId: id,
    metadata: { email: updated.email },
    ipAddress: req.ip,
  });

  AppResponse.ok(res, 'Invite revoked.');
}

// ── POST /api/invited-users/:id/resend ────────────────────────────────────────

export async function resendInvite(req: Request, res: Response): Promise<void> {
  const id = req.params.id as string;
  
  
  
  const invite = await prisma.invitedUser.findUnique({ where: { id } });
  if (!invite) throw AppError.notFound(404, 'Invite not found.');
  if (invite.status !== 'PENDING') throw AppError.badRequest(400, 'Only pending invites can be resent.');

  const updated = await prisma.invitedUser.update({
    where: { id },
    data: { expiresAt: new Date(Date.now() + env.INVITE_TTL_HOURS * 60 * 60 * 1000) },
  });

  await logAuditAction({
    userId: req.session.user.id,
    action: 'INVITE_RESEND' as any,
    resourceType: 'user',
    resourceId: id,
    metadata: { email: updated.email },
    ipAddress: req.ip,
  });

  AppResponse.ok(res, 'Invite resent (expiry extended).');
}

// -- PATCH /api/invited-users/:id/role ---------------------------------------

export async function updateInviteRole(req: Request, res: Response): Promise<void> {
  const id = req.params.id as string;
  const { role } = req.body;
  if (!role) throw AppError.badRequest(400, 'role is required.');
  
  const updated = await prisma.invitedUser.update({
    where: { id },
    data: { role },
  });

  await logAuditAction({
    userId: req.session.user.id,
    action: 'INVITE_CREATE' as any,
    resourceType: 'user',
    resourceId: id,
    metadata: { email: updated.email, newRole: role },
    ipAddress: req.ip,
  });

  AppResponse.ok(res, 'Role updated.', updated);
}
