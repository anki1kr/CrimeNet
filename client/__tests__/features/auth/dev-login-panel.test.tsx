import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DevLoginPanel } from '@/features/auth/components/dev-login-panel';

const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const accounts = { accounts: [{ role: 'INSPECTOR', name: 'Sample inspector' }] };

describe('DevLoginPanel', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('renders nothing when the server has no sample sign-in', async () => {
    const fetchMock = vi.fn().mockResolvedValue(reply(404, {}));
    vi.stubGlobal('fetch', fetchMock);
    const { container } = render(<DevLoginPanel onSignedIn={vi.fn()} />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });

  it('signs in as the chosen role', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(reply(200, accounts)).mockResolvedValueOnce(reply(200, { ok: true }));
    vi.stubGlobal('fetch', fetchMock);
    const onSignedIn = vi.fn();
    render(<DevLoginPanel onSignedIn={onSignedIn} />);
    fireEvent.click(await screen.findByRole('button', { name: /Sample inspector/i }));
    await waitFor(() => expect(onSignedIn).toHaveBeenCalled());
    expect(fetchMock.mock.calls[1]![0]).toBe('/api/auth/dev/sign-in');
    expect(JSON.parse(fetchMock.mock.calls[1]![1].body)).toEqual({ role: 'INSPECTOR' });
  });

  it('says why when sign-in fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(reply(200, accounts)).mockResolvedValueOnce(reply(404, { message: 'Sample accounts are not seeded.' })),
    );
    const onSignedIn = vi.fn();
    render(<DevLoginPanel onSignedIn={onSignedIn} />);
    fireEvent.click(await screen.findByRole('button', { name: /Sample inspector/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Sample accounts are not seeded.');
    expect(onSignedIn).not.toHaveBeenCalled();
  });
});
