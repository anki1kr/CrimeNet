import { apiClient, typedApiClient } from '@/lib/api/client';
import { AppError } from '@/lib/api/error';
import { INLINE_ERRORS } from '@/lib/api/inline-errors';
import type {
  AccessDecision,
  AccessRequestData,
  BreakGlassReviewData,
  ExpiringGrantData,
} from '../components/approvals/types';

function failure(error: unknown, status: number): AppError {
  const message = (error as { message?: unknown } | null | undefined)?.message;
  return new AppError(
    typeof message === 'string' && message ? message : `Request failed (HTTP ${status})`,
    status,
  );
}

export async function fetchInbox(): Promise<AccessRequestData[]> {
  const { data, error, response } = await typedApiClient.GET('/api/access-requests', {
    params: { query: { box: 'inbox' } },
    headers: INLINE_ERRORS,
  });
  if (error || !data) throw failure(error, response.status);
  return data.data.requests;
}

export async function fetchMyGrants(): Promise<ExpiringGrantData[]> {
  const { data, error, response } = await typedApiClient.GET('/api/access-requests/grants/mine', {
    headers: INLINE_ERRORS,
  });
  if (error || !data) throw failure(error, response.status);
  return data.data.grants;
}

export type BreakGlassResult =
  | { available: false }
  | { available: true; reviews: BreakGlassReviewData[] };

/** The server has no review route yet, so a 404 is an expected answer. */
export async function fetchBreakGlass(): Promise<BreakGlassResult> {
  // Untyped client: the path is not in the OpenAPI spec because no route serves it.
  const { data, error, response } = await apiClient.GET('/api/access/break-glass', {
    headers: INLINE_ERRORS,
  });
  if (response.status === 404) return { available: false };
  if (error) throw failure(error, response.status);
  return { available: true, reviews: data?.data?.reviews ?? [] };
}

export async function decideItem(
  requestId: string,
  itemId: string,
  decision: AccessDecision,
  reason?: string,
): Promise<void> {
  const { error, response } = await typedApiClient.POST('/api/access-requests/{id}/items/{itemId}/decide', {
    params: { path: { id: requestId, itemId } },
    body: reason ? { decision, reason } : { decision },
    headers: INLINE_ERRORS,
  });
  if (error) throw failure(error, response.status);
}

export async function revokeGrant(grantId: string, reason: string): Promise<void> {
  const { error, response } = await typedApiClient.DELETE('/api/access-requests/grants/{id}', {
    params: { path: { id: grantId } },
    body: reason ? { reason } : {},
    headers: INLINE_ERRORS,
  });
  if (error) throw failure(error, response.status);
}
