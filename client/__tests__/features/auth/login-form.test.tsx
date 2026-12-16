import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LoginForm } from '@/features/auth/components/login-form';

vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams() }));
vi.mock('@/features/auth/lib/auth-client', () => ({ signIn: { social: vi.fn() } }));

function answer(methods: unknown, ok = true) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) =>
      url.endsWith('sign-in-methods') ? { ok, status: ok ? 200 : 500, json: async () => methods } : { ok: false },
    ),
  );
}

afterEach(() => vi.unstubAllGlobals());

describe('sign-in page', () => {
  it('offers Google when it is set up', async () => {
    answer({ google: true });
    render(<LoginForm />);
    expect(await screen.findByRole('button', { name: /Continue with Google/ })).toBeTruthy();
  });

  it('says so, and offers no dead button, when it is not', async () => {
    answer({ google: false });
    render(<LoginForm />);
    expect(await screen.findByText(/not set up on this installation/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Google/ })).toBeNull();
  });

  it('reports a server it cannot reach', async () => {
    answer(null, false);
    render(<LoginForm />);
    expect((await screen.findByRole('alert')).textContent).toContain('could not be reached');
  });
});
