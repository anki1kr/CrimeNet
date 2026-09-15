import { env } from '../env.js';

/**
 * A thin seam for real Vault/KMS integration later.
 * Currently falls back to environment variables.
 */
export function getSecret(key: string): string {
  // In production, this would make an async call to Vault/KMS
  // For the demo, we read from process.env (or our parsed env.js)
  
  if (key === 'GATEWAY_SECRET_TOKEN') {
    // A hardcoded fallback for a real credential is an anti-pattern.
    // If the token isn't provided via the environment, we fail loudly here.
    if (!env.GATEWAY_SECRET_TOKEN) {
      throw new Error('Missing required secret: GATEWAY_SECRET_TOKEN');
    }
    return env.GATEWAY_SECRET_TOKEN;
  }
  
  return process.env[key] || '';
}
