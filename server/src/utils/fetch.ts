import { env } from '../env.js';
import { logger } from './logger.js';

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

/**
 * Drop-in replacement for the global fetch().
 * All outbound HTTP calls in the server MUST use this function.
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

  const parsed = new URL(urlStr);
  const host = parsed.hostname;
  const allowed = isHostAllowed(host);

  // Check data classification policy
  let classification = 'ROUTINE';
  let cleanedInit = init ? { ...init } : undefined;
  
  if (cleanedInit?.headers) {
    const headers = new Headers(cleanedInit.headers);
    if (headers.has('x-data-classification')) {
      classification = headers.get('x-data-classification')!.toUpperCase();
      headers.delete('x-data-classification');
      cleanedInit.headers = headers;
    }
  }

  const isInternalHost = host === 'localhost' || host === '127.0.0.1' || host === '::1' || host.match(/^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[0-1])\.)/);
  
  if (!isInternalHost) {
    const maxClass = env.EXTERNAL_PROVIDER_ALLOWED_CLASSIFICATIONS;
    const classLevel = (c: string) => c === 'RESTRICTED' ? 3 : c === 'SENSITIVE' ? 2 : 1;
    
    if (classLevel(classification) > classLevel(maxClass)) {
      const msg = `[Egress] Data classification policy violation: blocked ${classification} payload to external host ${host} (max allowed: ${maxClass})`;
      logger.error(msg);
      throw new Error(msg);
    }
  }

  if (env.EGRESS_MODE === 'airgapped' && !allowed) {
    const msg = `[Egress] airgapped – blocked outbound call to non-allowlisted host: ${host}`;
    logger.error(msg);
    // Throw a plain Error (not AppError) so this works outside of HTTP request context too
    throw new Error(msg);
  }

  if (!allowed && env.EGRESS_MODE === 'restricted') {
    logger.warn(`[Egress] restricted – outbound call to non-allowlisted host: ${host}`);
  }

  return fetch(url, cleanedInit);
}
