/**
 * Route Registry
 * Utility to inspect Express and extract all registered routes.
 */
import type { Express, Router } from 'express';

export interface RouteInfo {
  method: string;
  path: string;
  hasAuth: boolean;
  permission?: string;
  hasAudit: boolean;
  auditAction?: string;
}

export function getRegisteredRoutes(app: Express): RouteInfo[] {
  const routes: RouteInfo[] = [];

  function print(path: string[], layer: any) {
    if (layer.route) {
      layer.route.stack.forEach(print.bind(null, path.concat(split(layer.route.path))));
    } else if (layer.name === "router" && layer.handle.stack) {
      layer.handle.stack.forEach(print.bind(null, path.concat(split(layer.regexp))));
    } else if (layer.method) {
      const fullPath = path.concat(split(layer.route?.path ?? '')).filter(Boolean).join('/');
      const finalPath = `/${fullPath}`.replace(/\/+/g, '/');
      
      let hasAuth = false;
      let permission: string | undefined;
      let hasAudit = false;
      let auditAction: string | undefined;

      const stack = layer.route ? layer.route.stack : [layer];
      
      for (const s of stack) {
        if (s.name === 'requireAuth') {
          hasAuth = true;
        } else if (s.handle && (s.handle as any).__permission) {
          permission = (s.handle as any).__permission;
        } else if (s.handle && (s.handle as any).__auditAction) {
          hasAudit = true;
          auditAction = (s.handle as any).__auditAction;
        }
        if (s.handle && s.handle.name === 'requireAuth') hasAuth = true;
      }

      routes.push({
        method: layer.method.toUpperCase(),
        path: finalPath,
        hasAuth,
        permission,
        hasAudit,
        auditAction,
      });
    }
  }

  function split(thing: any): string[] {
    if (!thing) {
      return [""];
    }
    if (typeof thing === "string") {
      return thing.split("/");
    } else if (thing.fast_slash) {
      return [""];
    } else {
      const match = thing.toString()
        .replace("\\/?", "")
        .replace("(?=\\/|$)", "$")
        .match(/^\/\^((?:\\[.*+?^${}()|[\]\\\/]|[^.*+?^${}()|[\]\\\/])*)\$\//);
      return match ? match[1].replace(/\\(.)/g, "$1").split("/") : ["<complex>"];
    }
  }

  const router = (app as any).router || (app as any)._router;
  router.stack.forEach(print.bind(null, []));
  return routes;
}
