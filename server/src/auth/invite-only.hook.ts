/**
 * Invite-only sign-in gate — Better Auth databaseHooks.user.create.before
 *
 * Called by Better Auth on every first-time Google sign-in (i.e., when it
 * would create a new `user` row). We check whether the incoming email has a
 * matching InvitedUser row with status PENDING.
 *
 *  ✅ Match + PENDING  → let the user be created; copy role / policeStationId
 *                        onto the new user; flip InvitedUser to ACTIVE.
 *  ❌ No match         → throw → Better Auth rejects the sign-in; no user
 *                        row is ever written.
 *
 * This ensures Google OAuth proves only *identity* (who you are); the
 * *authorization* decision (are you allowed in at all, and with which role)
 * lives entirely in InvitedUser — a table only an ADMIN can write to.
 */

import type { GenericEndpointContext } from 'better-auth';
import prisma from '../lib/db.js';
import { AppError } from '../types/app-error.js';

// The shape Better Auth passes to the before-create hook.
// `& Record<string, unknown>` is what the Better Auth type requires.
type UserBeforeCreateInput = {
  id: string;
  email: string;
  name: string;
  image?: string | null | undefined;
  createdAt: Date;
  updatedAt: Date;
  emailVerified: boolean;
} & Record<string, unknown>;

/**
 * databaseHooks.user.create.before handler.
 *
 * Return value semantics (Better Auth 1.x):
 *   - Return `{ data: { ...user, role, policeStationId } }` → creation
 *     proceeds with the mutated data.
 *   - Throw an error → creation is aborted; Better Auth propagates the
 *     error message back to the client as a sign-in failure.
 */
export async function inviteOnlyCreateBefore(
  user: UserBeforeCreateInput,
  _context: GenericEndpointContext | null,
): Promise<{ data: UserBeforeCreateInput }> {
  const { email } = user;

  const normalizedEmail = email.toLowerCase().trim();

  const { env } = await import('../env.js');
  if (env.ALLOWED_EMAIL_DOMAINS) {
    const domain = normalizedEmail.split('@')[1] || '';
    const allowed = env.ALLOWED_EMAIL_DOMAINS.split(',').map((d: string) => d.trim().toLowerCase());
    if (!allowed.includes(domain)) {
      throw AppError.forbidden(403, 'Email domain not allowed');
    }
  }

  // Look up an invite for this email (just to get role/station data).
  const invite = await prisma.invitedUser.findUnique({
    where: { email: normalizedEmail },
    select: { id: true, status: true, role: true, policeStationId: true, expiresAt: true },
  });

  if (!invite || invite.status !== 'PENDING' || invite.expiresAt < new Date()) {
    throw AppError.forbidden(
      403,
      invite?.status === 'ACTIVE'
        ? 'Your account is already active — sign in again if you were signed out.'
        : invite?.expiresAt && invite.expiresAt < new Date()
        ? 'Your invite has expired.'
        : 'Your account has not been provisioned. Contact your station admin.',
    );
  }

  // Atomic consumption: ensures no double-use race.
  const { count } = await prisma.invitedUser.updateMany({
    where: { id: invite.id, status: 'PENDING', expiresAt: { gt: new Date() } },
    data: { status: 'ACTIVE', activatedAt: new Date() },
  });

  if (count !== 1) {
    throw AppError.forbidden(403, 'Your invite is no longer valid or has already been used.');
  }

  // Set mid-creation flag for the session hook in the same context
  if (_context) {
    (_context as any).__isMidCreation = true;
  }

  // Return the mutated user data — Better Auth's hook contract requires
  // wrapping it in `{ data: ... }` (see init-options type definition).
  // role and policeStationId land on the user row via additionalFields.
  return {
    data: {
      ...user,
      email: normalizedEmail,
      role: invite.role,
      policeStationId: invite.policeStationId || undefined,
    },
  };
}

export async function syncUserOnSessionCreate(
  session: any,
  _context: GenericEndpointContext | null,
): Promise<{ data: any }> {
  // We need to look up the user by session.userId
  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, email: true, banned: true },
  });

  if (!user) {
    if (_context && (_context as any).__isMidCreation) {
      return { data: session };
    }
    throw AppError.forbidden(403, 'User record not found and not in creation context');
  }
  if (user.banned) throw AppError.forbidden(403, 'Your account is banned');

  // Verify authoritative invite
  const invite = await prisma.invitedUser.findUnique({
    where: { email: user.email },
    select: { status: true, role: true, policeStationId: true },
  });

  if (!invite || invite.status === 'REVOKED') {
    throw AppError.forbidden(403, 'Your access has been revoked');
  }

  // Synchronize role and policeStationId if they drifted
  await prisma.user.update({
    where: { id: user.id },
    data: { role: invite.role, policeStationId: invite.policeStationId },
  });

  // Enforce max 2 concurrent sessions
  const activeSessions = await prisma.session.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: 'desc' },
  });
  if (activeSessions.length >= 2) {
    const toRevoke = activeSessions.slice(1); // keep the most recent 1, plus this new 1 = 2
    for (const sess of toRevoke) {
      await prisma.session.delete({ where: { id: sess.id } });
    }
  }

  return { data: session };
}
