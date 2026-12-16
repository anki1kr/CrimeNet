import { describe, expect, it } from 'bun:test';
import { checkReadiness } from '../src/health/readiness.js';

const up = async () => {};
const down = async () => {
  throw new Error('connect ECONNREFUSED postgres:5432 user=crimenet');
};

describe('checkReadiness', () => {
  it('is ok when every dependency answers, whatever optional features are missing', async () => {
    const report = await checkReadiness(
      { services: { postgres: up }, features: { llm: { configured: false, missing: ['LLM_API_KEY'] } } },
      () => {},
    );
    expect(report).toEqual({ status: 'ok', services: { postgres: 'ok' }, features: { llm: 'not_configured: LLM_API_KEY' } });
  });

  it('is degraded when one dependency fails, without telling the caller why', async () => {
    const failures: string[] = [];
    const report = await checkReadiness({ services: { postgres: down, neo4j: up }, features: {} }, (s) => failures.push(s));
    expect(report.status).toBe('degraded');
    expect(report.services).toEqual({ postgres: 'error', neo4j: 'ok' });
    expect(JSON.stringify(report)).not.toContain('ECONNREFUSED');
    expect(failures).toEqual(['postgres']);
  });

  it('does not hang on a dependency that never answers', async () => {
    const report = await checkReadiness({ services: { inngest: () => new Promise(() => {}) }, features: {} }, () => {}, 20);
    expect(report.services.inngest).toBe('error');
  });
});
