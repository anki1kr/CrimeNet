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

      const stack = layer.route ? layer.route.stack : [layer];
      
      for (const s of stack) {
        if (s.name === 'requireAuth') {
          hasAuth = true;
        } else if (s.handle && (s.handle as any).__permission) {
          permission = (s.handle as any).__permission;
        }
        if (s.handle && s.handle.name === 'requireAuth') hasAuth = true;
      }

      routes.push({
        method: layer.method.toUpperCase(),
        path: finalPath,
        hasAuth,
        permission,
      });
    }
  }

  function split(thing: any): string[] {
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

  app._router.stack.forEach(print.bind(null, []));
  return routes;
}
