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

  // Look up an invite for this email.
  const invite = await prisma.invitedUser.findUnique({
    where: { email },
    select: { id: true, status: true, role: true, policeStationId: true },
  });

  if (!invite || invite.status !== 'PENDING') {
    throw AppError.forbidden(
      403,
      invite?.status === 'ACTIVE'
        ? 'Your account is already active — sign in again if you were signed out.'
        : 'Your account has not been provisioned. Contact your station admin.',
    );
  }

  // Flip the invite to ACTIVE and stamp the activation time.
  await prisma.invitedUser.update({
    where: { id: invite.id },
    data: { status: 'ACTIVE', activatedAt: new Date() },
  });

  // Return the mutated user data — Better Auth's hook contract requires
  // wrapping it in `{ data: ... }` (see init-options type definition).
  // role and policeStationId land on the user row via additionalFields.
  return {
    data: {
      ...user,
      role: invite.role,
      policeStationId: invite.policeStationId ?? null,
    },
  };
}
