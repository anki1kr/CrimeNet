import { env } from '../env.js';

/**
 * A thin seam for real Vault/KMS integration later.
 * Currently falls back to environment variables.
 */
export function getSecret(key: string): string {
  // In production, this would make an async call to Vault/KMS
  // For the demo, we read from process.env (or our parsed env.js)
  
  // Example predefined mocks for the hackathon
  if (key === 'GATEWAY_SECRET_TOKEN') {
    return process.env.GATEWAY_SECRET_TOKEN || 'dev-gateway-token-123';
  }
  
  return process.env[key] || '';
}
