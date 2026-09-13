'use client';

import { ReactNode } from 'react';
import { useSession } from '@/features/auth/lib/auth-client';
import { hasAccess, Resource, Action, Role } from '@/lib/permissions';

interface CanAccessProps {
  resource: Resource;
  action?: Action; // Optional for now since RBAC_POLICY mostly defines resource-level scopes
  fallback?: ReactNode;
  children: ReactNode;
}

export function CanAccess({ resource, action, fallback = null, children }: CanAccessProps) {
  const { data: session, isPending } = useSession();

  if (isPending) {
    return null; // Or a skeleton/loading state if preferred
  }

  // The better-auth user object includes our custom 'role' field via additionalFields.
  // We cast it since it's injected by the database hook.
  const userRole = (session?.user as any)?.role as Role | undefined;

  if (!userRole) {
    return fallback;
  }

  const allowed = hasAccess(userRole, resource);

  if (!allowed) {
    return fallback;
  }

  return <>{children}</>;
}
