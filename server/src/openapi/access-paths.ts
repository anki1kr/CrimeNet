/**
 * Typed OpenAPI paths for the approvals screens, so the generated client types
 * describe the real request and response bodies.
 */
import { z } from 'zod';
import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import './setup.js';
import { decideItemSchema, listBoxSchema, revokeGrantSchema } from '../access/access.schemas.js';
import { accessGrantViewSchema, accessRequestViewSchema } from '../access/access-view.schemas.js';

function envelope<T extends z.ZodType>(data: T) {
  return z.object({ success: z.boolean(), message: z.string(), data });
}

function json<T extends z.ZodType>(description: string, schema: T) {
  return { description, content: { 'application/json': { schema } } };
}

export function registerAccessPaths(registry: OpenAPIRegistry): void {
  const AccessRequestView = registry.register('AccessRequestView', accessRequestViewSchema);
  const AccessGrantView = registry.register('AccessGrantView', accessGrantViewSchema);
  const ApiFailure = registry.register('ApiFailure', z.object({ success: z.boolean(), message: z.string() }));

  const failure = json('Request refused', ApiFailure);
  const done = json('Success', envelope(z.null()));

  registry.registerPath({
    method: 'get',
    path: '/api/access-requests',
    request: { query: z.object({ box: listBoxSchema.optional() }) },
    responses: {
      200: json('Access requests', envelope(z.object({ requests: z.array(AccessRequestView) }))),
      default: failure,
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/access-requests/{id}/items/{itemId}/decide',
    request: {
      params: z.object({ id: z.string(), itemId: z.string() }),
      body: { content: { 'application/json': { schema: decideItemSchema } } },
    },
    responses: { 200: done, default: failure },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/access-requests/grants/mine',
    responses: {
      200: json('Own active grants', envelope(z.object({ grants: z.array(AccessGrantView) }))),
      default: failure,
    },
  });

  registry.registerPath({
    method: 'delete',
    path: '/api/access-requests/grants/{id}',
    request: {
      params: z.object({ id: z.string() }),
      body: { content: { 'application/json': { schema: revokeGrantSchema } } },
    },
    responses: { 200: done, default: failure },
  });
}
