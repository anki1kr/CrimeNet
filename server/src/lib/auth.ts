/**
 * Better Auth configuration — the single place where session issuance,
 * Google OAuth, plugins, and the invite-only hook are wired together.
 *
 * What changed from the initial stub (§6, build-spec-v5):
 *   - Reads env vars from `env.ts` (typed, validated at startup) instead of
 *     bare process.env access.
 *   - Adds `additionalFields` for `role` and `policeStationId` so they land
 *     on the Better Auth `user` table (matching schema.prisma §6.3).
 *   - Adds the `bearer` plugin (short-lived rotating session tokens sent as
 *     Authorization: Bearer <token> from the Next.js client).
 *   - Adds the `admin` plugin (`banUser`, `revokeUserSessions` for account
 *     lifecycle management — §6.4).
 *   - Restricts Google sign-in to env.ALLOWED_GOOGLE_WORKSPACE_DOMAIN via
 *     the `hd` parameter (§6.2).
 *   - Wires in the invite-only databaseHooks.user.create.before gate (§6.3).
 *   - Sets trustedOrigins to env.CLIENT_URL so the browser session cookie
 *     isn't silently rejected on the cross-origin Next.js ↔ Express split
 *     (v5 §13, "worth a look later" item).
 */

import { betterAuth } from 'better-auth';
import { bearer, admin, twoFactor, genericOAuth } from 'better-auth/plugins';
import { passkey } from '@better-auth/passkey';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import prisma from './db.js';
import { env } from '../env.js';
import { featureState } from '../config/features.js';
import { inviteOnlyCreateBefore, syncUserOnSessionCreate } from '../auth/invite-only.hook.js';
import { devLogin } from '../auth/dev-login.plugin.js';
import { signInMethods } from '../auth/sign-in-methods.plugin.js';

export const auth = betterAuth({
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,

  // Allow cookies to be sent from the Next.js frontend origin.
  trustedOrigins: [env.CLIENT_URL],

  // Prisma adapter — shares the same PrismaClient singleton as the rest of
  // the app (one connection pool, not two — §5, §13.1 of build-spec-v5).
  database: prismaAdapter(prisma, {
    provider: 'postgresql',
  }),

  // ── Google OAuth — the only sign-in method (§6.2) ───────────────────────
  socialProviders: featureState(env, 'googleSignIn').configured ? {
    google: {
      clientId: env.GOOGLE_CLIENT_ID!,
      clientSecret: env.GOOGLE_CLIENT_SECRET!,
      // Restrict to the agency's Google Workspace domain.
      // Better Auth 1.7+ enforces this against the `hd` claim in the
      // verified id_token — not just as a UI hint to Google's consent screen.
      // In demo/dev, set ALLOWED_GOOGLE_WORKSPACE_DOMAIN="gmail.com" to allow
      // personal accounts; in production set to the agency Workspace domain.
      hd: env.ALLOWED_GOOGLE_WORKSPACE_DOMAIN === 'gmail.com' ? undefined : env.ALLOWED_GOOGLE_WORKSPACE_DOMAIN,
    },
  } : {},

  // ── Plugins ────────────────────────────────────────────────────────────────
  plugins: [
    signInMethods({ google: featureState(env, 'googleSignIn').configured }),
    // bearer: issues short-lived rotating session tokens as
    // Authorization: Bearer <token> — consumed by the Next.js client (§6.4).
    bearer(),
    // admin: exposes banUser / revokeUserSessions for account lifecycle (§6.4).
    admin(),
    // twoFactor: TOTP and backup codes
    twoFactor({
      issuer: "CrimeNet",
    }),
    // Sample accounts for local use; the settings schema forbids this in production.
    ...(env.AUTH_DEV_LOGIN && env.NODE_ENV !== 'production' ? [devLogin()] : []),
    // passkey: WebAuthn support
    passkey(),
    // genericOAuth: configurable OIDC provider
    genericOAuth({
      config: featureState(env, 'oidcSignIn').configured ? [
        {
          providerId: "oidc",
          discoveryUrl: env.OIDC_ISSUER!,
          clientId: env.OIDC_CLIENT_ID!,
          clientSecret: env.OIDC_CLIENT_SECRET!,
          scopes: env.OIDC_SCOPES ? env.OIDC_SCOPES.split(",") : [],
        }
      ] : []
    }),
  ],

  // ── Additional fields on the User table (§6.3) ───────────────────────────
  // `role` and `policeStationId` are written by the invite-only hook on first
  // sign-in and must live directly on the user row (no second profile table).
  user: {
    additionalFields: {
      role: {
        type: 'string',
        required: false,
        defaultValue: null,
        input: false, // not user-supplied; set only by the hook / ADMIN
      },
      policeStationId: {
        type: 'string',
        required: false,
        defaultValue: null,
        input: false,
      },
    },
  },

  // ── Invite-only gate (§6.3) ───────────────────────────────────────────────
  databaseHooks: {
    user: {
      create: {
        before: inviteOnlyCreateBefore,
      },
    },
    session: {
      create: {
        before: syncUserOnSessionCreate,
        after: async (session: any) => {
          const { logAuditAction } = await import('../audit/audit.service.js');
          await logAuditAction({
            userId: session.userId,
            action: 'LOGIN',
            resourceType: 'user',
            resourceId: session.userId,
            metadata: { sessionId: session.id },
            ipAddress: session.ipAddress ?? undefined,
          });
        }
      },
      delete: {
        after: async (session: any) => {
          if (!session) return;
          const { logAuditAction } = await import('../audit/audit.service.js');
          await logAuditAction({
            userId: session.userId,
            action: 'LOGOUT',
            resourceType: 'user',
            resourceId: session.userId,
            metadata: { sessionId: session.id },
          });
        }
      }
    },
  },

  // ── Sessions ──────────────────────────────────────────────────────────────────
  session: {
    // The absolute lifetime. Nothing extends it, and requireAuth checks it from the start time too.
    expiresIn: env.SESSION_MAX_HOURS * 60 * 60,
    // Left on, a read of the session renews it and rewrites updatedAt, which is the record of the
    // last activity: requireAuth would then never see an idle session. It keeps updatedAt itself.
    disableSessionRefresh: true,
  },

  advanced: {
    cookiePrefix: env.BETTER_AUTH_COOKIE_PREFIX || "crimenet",
    defaultCookieAttributes: {
      secure: true,
      httpOnly: true,
      sameSite: "lax",
    }
  }
});