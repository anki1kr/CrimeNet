/** Tells the sign-in page which ways in are set up here, so it offers only ones that work. */
import { createAuthEndpoint } from 'better-auth/api';
import type { BetterAuthPlugin } from 'better-auth';

export const signInMethods = (methods: { google: boolean }) =>
  ({
    id: 'sign-in-methods',
    endpoints: {
      signInMethods: createAuthEndpoint('/sign-in-methods', { method: 'GET' }, async (ctx) => ctx.json(methods)),
    },
  }) satisfies BetterAuthPlugin;
