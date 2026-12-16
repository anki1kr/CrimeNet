/** A session ends after the idle time and, however busy it is, after the maximum time. */
import { afterAll, beforeEach, describe, expect, it, mock } from 'bun:test';
import { Router } from 'express';
import { betterAuth } from 'better-auth';
import { memoryAdapter } from 'better-auth/adapters/memory';
import { devLogin } from '../src/auth/dev-login.plugin.js';
import { devEmail } from '../src/auth/dev-accounts.js';
import { serve } from './helpers/http.js';

const HOUR = 3_600_000;
const MINUTE = 60_000;
const real = await import('../src/lib/auth.js');
const sessionSettings = real.auth.options.session;

let current: Record<string, unknown> = {};
const touched: string[] = [];
const ended: string[] = [];
mock.module('../src/lib/auth.js', () => ({
  auth: { api: { getSession: async () => ({ user: { id: 'u1', role: 'INSPECTOR' }, session: { id: 's1', ...current } }) } },
}));
mock.module('../src/lib/db.js', () => ({
  default: {
    session: {
      updateMany: async ({ where }: { where: { id: string } }) => void touched.push(where.id),
      deleteMany: async ({ where }: { where: { id: string } }) => void ended.push(where.id),
    },
  },
}));

const { requireAuth } = await import('../src/middleware/require-auth.middleware.js');
const router = Router();
router.get('/', requireAuth, (_req, res) => void res.json({ ok: true }));
const server = serve([['/probe', router]]);
afterAll(() => server.close());

const ago = (ms: number) => new Date(Date.now() - ms);
const call = () => fetch(`${server.url}/probe`);
beforeEach(() => {
  touched.length = 0;
  ended.length = 0;
});

describe('session lifetime', () => {
  it('is not renewed by the sign-in library, which would hide the idle time and have no end', async () => {
    const user = { id: 'u1', email: devEmail('INSPECTOR'), name: 'Sample inspector', emailVerified: true, createdAt: new Date(), updatedAt: new Date() };
    const store: Record<string, any[]> = { user: [user], session: [], account: [], verification: [] };
    const auth = betterAuth({
      baseURL: 'http://localhost:3000',
      secret: 'x'.repeat(32),
      database: memoryAdapter(store),
      session: sessionSettings,
      plugins: [devLogin()],
    });
    const signedIn = await auth.handler(
      new Request('http://localhost:3000/api/auth/dev/sign-in', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'http://localhost:3000' },
        body: JSON.stringify({ role: 'INSPECTOR' }),
      }),
    );
    const cookie = signedIn.headers.get('set-cookie')!.split(';')[0]!;

    // Forty minutes later, with nothing done in between.
    const row = store['session']![0];
    const expiresAt = new Date(row.expiresAt.getTime() - 40 * MINUTE);
    Object.assign(row, { createdAt: ago(40 * MINUTE), updatedAt: ago(40 * MINUTE), expiresAt });
    const seen = await auth.api.getSession({ headers: new Headers({ cookie }) });

    expect(Date.now() - new Date(seen!.session.updatedAt).getTime()).toBeGreaterThanOrEqual(40 * MINUTE);
    expect(new Date(seen!.session.expiresAt).getTime()).toBe(expiresAt.getTime());
  });

  it('refuses and ends a session that has been idle too long', async () => {
    current = { createdAt: ago(HOUR), updatedAt: ago(31 * MINUTE) };
    const res = await call();
    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ error: 'SESSION_IDLE_TIMEOUT' });
    expect(ended).toEqual(['s1']);
    expect(touched).toEqual([]);
  });

  it('refuses and ends a session past its maximum age, however recently it was used', async () => {
    current = { createdAt: ago(13 * HOUR), updatedAt: ago(0) };
    const res = await call();
    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ error: 'SESSION_EXPIRED' });
    expect(ended).toEqual(['s1']);
  });

  it('refuses a session with no start time', async () => {
    current = { updatedAt: ago(0) };
    expect((await call()).status).toBe(401);
  });

  it('counts a permitted request as activity', async () => {
    current = { createdAt: ago(HOUR), updatedAt: ago(5 * MINUTE) };
    expect((await call()).status).toBe(200);
    expect(touched).toEqual(['s1']);
    expect(ended).toEqual([]);
  });
});
