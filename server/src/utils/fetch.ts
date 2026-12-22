import { env } from '../env.js';
import { logger } from './logger.js';
import { AppError } from '../types/app-error.js';
import { caseDataClass } from '../security/case-data.js';

/**
 * Allowlist of hostnames that are permitted to receive outbound requests.
 * In airgapped mode, any host NOT on this list will cause an error to be thrown.
 * Extend this list via the EGRESS_ALLOWLIST env var (comma-separated) for custom deployments.
 */
const BUILTIN_ALLOWLIST = [
  'localhost',
  '127.0.0.1',
  '::1',
  // OpenAI-compatible endpoints
  'api.openai.com',
  // Pinecone
  'api.pinecone.io',
  // S3 / R2 compatible
  'amazonaws.com',
  'r2.cloudflarestorage.com',
];

function isHostAllowed(host: string): boolean {
  if (BUILTIN_ALLOWLIST.includes(host)) return true;
  if (host.endsWith('.pinecone.io')) return true;
  if (host.endsWith('.amazonaws.com')) return true;
  if (host.endsWith('.r2.cloudflarestorage.com')) return true;

  // Allow additional hosts from env
  if (env.EGRESS_ALLOWLIST) {
    const extra = env.EGRESS_ALLOWLIST.split(',').map(h => h.trim()).filter(Boolean);
    if (extra.includes(host) || extra.some(h => host.endsWith(`.${h}`))) return true;
  }

  return false;
}

const PRIVATE_ADDRESS = /^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[0-1])\.)/;

/** A host inside the network: this computer, a private address, a service by its bare name, or one marked so. */
function isInBoundary(host: string): boolean {
  if (host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]') return true;
  if (PRIVATE_ADDRESS.test(host) || /^[a-z0-9_-]+$/i.test(host)) return true;
  const marked = (env.IN_BOUNDARY_HOSTS ?? '').split(',').map((name) => name.trim().toLowerCase()).filter(Boolean);
  return marked.some((name) => host === name || host.endsWith(`.${name}`));
}

const LEVELS: Record<string, number> = { NONE: 0, ROUTINE: 1, SENSITIVE: 2, RESTRICTED: 3 };
/** An unknown word counts as the strictest reading. */
const levelOf = (classification: string): number => LEVELS[classification] ?? 3;

/** Refuses when this case's text is more sensitive than what may be sent outside the network. */
export async function assertMayLeave(url: string, declared?: string): Promise<void> {
  const host = new URL(url).hostname;
  if (isInBoundary(host)) return;
  const allowed = env.EXTERNAL_PROVIDER_ALLOWED_CLASSIFICATIONS;
  if (LEVELS[allowed] === LEVELS.RESTRICTED) return;
  const classification = (declared ?? (await caseDataClass())).toUpperCase();
  if (levelOf(classification) <= (LEVELS[allowed] ?? 0)) return;

  logger.error(`[Egress] Data classification policy violation: blocked ${classification} payload to external host ${host} (max allowed: ${allowed})`);
  throw AppError.forbidden(
    403,
    LEVELS[allowed] === LEVELS.NONE
      ? `Case text is not sent to services outside the network, so ${host} was not asked.`
      : `This case is marked ${classification.toLowerCase()}, so its text is not sent outside the network and ${host} was not asked.`,
  );
}

/**
 * Drop-in replacement for the global fetch(), for calls that carry case data.
 * What may leave depends on how sensitive the case is; `x-data-classification` overrides that.
 * In 'airgapped' mode, calls to non-allowlisted hosts are blocked with an error.
 * In 'restricted' mode, they proceed with a warning.
 * In 'open' mode, all calls pass through.
 */
export async function safeFetch(
  url: string | URL | globalThis.Request,
  init?: RequestInit
): Promise<Response> {
  const urlStr =
    typeof url === 'string' ? url
    : url instanceof URL ? url.toString()
    : (url as Request).url;

  const host = new URL(urlStr).hostname;
  const allowed = isHostAllowed(host);

  if (env.EGRESS_MODE === 'airgapped' && !allowed) {
    const msg = `[Egress] airgapped – blocked outbound call to non-allowlisted host: ${host}`;
    logger.error(msg);
    // Throw a plain Error (not AppError) so this works outside of HTTP request context too
    throw new Error(msg);
  }

  const headers = new Headers(init?.headers);
  const declared = headers.get('x-data-classification') ?? undefined;
  await assertMayLeave(urlStr, declared);

  if (!allowed && env.EGRESS_MODE === 'restricted') {
    logger.warn(`[Egress] restricted – outbound call to non-allowlisted host: ${host}`);
  }

  if (declared === undefined) return fetch(url, init);
  headers.delete('x-data-classification');
  return fetch(url, { ...init, headers });
}
