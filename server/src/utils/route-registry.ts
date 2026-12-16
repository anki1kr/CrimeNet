/**
 * Lists every route the application mounts, with whether an audit wrapper sits in front of it.
 * Express 5 does not keep a router's mount path on the app, so the mounts are recorded as
 * `registerRoutes` makes them.
 */
import type { Express } from 'express';

export interface RouteInfo {
  method: string;
  path: string;
  hasAudit: boolean;
}

type Layer = {
  handle: { __auditAction?: string; stack?: Layer[] };
  route?: { path: string; methods: Record<string, boolean>; stack: Layer[] };
};

export function getRegisteredRoutes(register: (app: Express) => void): RouteInfo[] {
  const mounts: { prefix: string; stack: Layer[] }[] = [];
  register({ use: (prefix: string, router: { stack: Layer[] }) => mounts.push({ prefix, stack: router.stack }) } as unknown as Express);

  return mounts.flatMap(({ prefix, stack }) => {
    let auditedByRouter = false;
    return stack.flatMap((layer) => {
      if (!layer.route) {
        // A router inside a router would be skipped without a word; fail instead.
        if (layer.handle.stack) throw new Error(`Nested router under ${prefix} is not listed`);
        auditedByRouter ||= Boolean(layer.handle.__auditAction);
        return [];
      }
      const { path, methods, stack: handlers } = layer.route;
      const hasAudit = auditedByRouter || handlers.some((h) => Boolean(h.handle.__auditAction));
      const full = path === '/' ? prefix : `${prefix}${path}`;
      return Object.keys(methods).map((method) => ({ method: method.toUpperCase(), path: full, hasAudit }));
    });
  });
}
