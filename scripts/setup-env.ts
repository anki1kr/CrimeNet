/**
 * Creates or completes the root `.env`: generates every local secret that is still empty and
 * never overwrites a value. Usage: bun scripts/setup-env.ts [path-to-env]
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { ENV_DOCS, INFRA_DOCS } from '../server/src/config/env-docs.ts';
import { fillEnv } from '../server/src/config/env-file.ts';

const root = path.join(import.meta.dir, '..');
const target = path.resolve(process.argv[2] ?? path.join(root, '.env'));
const generated = Object.entries({ ...ENV_DOCS, ...INFRA_DOCS })
  .filter(([, doc]) => doc.group === 'generated')
  .map(([key]) => key);

const { text, filled } = fillEnv(
  readFileSync(path.join(root, '.env.example'), 'utf8'),
  existsSync(target) ? readFileSync(target, 'utf8') : undefined,
  generated,
);
writeFileSync(target, text, { mode: 0o600 });
console.log(filled.length ? `Generated: ${filled.join(', ')}` : 'Nothing to generate; every secret is already set.');
console.log(`Settings file: ${target}`);
