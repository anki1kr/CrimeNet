import React from 'react';
import { render, screen } from '@testing-library/react';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { AppShell } from '@/components/app-shell/app-shell';
import { adminItems, workItems } from '@/components/app-shell/nav-items';

vi.mock('next/navigation', () => ({ usePathname: () => '/cases' }));
vi.mock('@/features/auth/lib/auth-client', () => ({
  signOut: vi.fn(),
  useSession: () => ({ data: { user: { name: 'Sample inspector', role: 'INSPECTOR' } } }),
}));
vi.mock('@/lib/hooks/use-can', () => ({ usePermissions: () => ({ data: [{ resource: 'case', action: 'read' }] }) }));
vi.mock('@/features/core/components/theme-toggle', () => ({ ThemeToggle: () => null }));

describe('AppShell', () => {
  it('only links to pages that exist', () => {
    for (const item of [...workItems, ...adminItems]) {
      expect(existsSync(resolve(process.cwd(), `app/(protected)${item.href}/page.tsx`)), item.href).toBe(true);
    }
  });

  it('shows what the role may open, and who is signed in', () => {
    window.matchMedia ??= (() => ({ matches: false, addEventListener() {}, removeEventListener() {} })) as never;
    render(<AppShell>content</AppShell>);
    expect(screen.getByRole('link', { name: 'Cases' })).toHaveAttribute('href', '/cases');
    expect(screen.getByRole('link', { name: 'Home' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Users' })).not.toBeInTheDocument();
    expect(screen.getByText('Sample inspector')).toBeInTheDocument();
  });
});
