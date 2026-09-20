/**
 * Centralised environment variable validation.
 *
 * Import `env` from here — never read `process.env` directly in lib/ or
 * anywhere else that consumes environment variables.  This module throws at
 * startup if any required variable is missing or malformed, so failures are
 * loud and immediate rather than silent surprises at first use.
 */

import { z } from 'zod';
import 'dotenv/config';

export const stringbool = () => z.enum(['true', 'false', '1', '0', 'yes', 'no', 'on', 'off']).transform(val => ['true', '1', 'yes', 'on'].includes(val.toLowerCase())).or(z.boolean());

export const envSchema = z.object({
  // ── Database ────────────────────────────────────────────────────────────────
  DATABASE_URL: z.string().url('DATABASE_URL must be a valid connection URL'),

  // ── Better Auth ─────────────────────────────────────────────────────────────
  BETTER_AUTH_SECRET: z.string().min(16, 'BETTER_AUTH_SECRET must be at least 16 characters'),
  BETTER_AUTH_URL: z.string().url('BETTER_AUTH_URL must be a valid URL'),

  // ── Google OAuth ─────────────────────────────────────────────────────────────
  GOOGLE_CLIENT_ID: z.string().min(1, 'GOOGLE_CLIENT_ID is required'),
  GOOGLE_CLIENT_SECRET: z.string().min(1, 'GOOGLE_CLIENT_SECRET is required'),
  /**
   * Restrict sign-in to this Google Workspace domain (the `hd` OAuth param).
   * Set to your agency domain in production (e.g. "police.gov.in").
   * In dev/demo, can be any string — the hd check is still enforced by Google
   * only if the account belongs to a Workspace; personal accounts are rejected
   * unless you set hd=* (not recommended for production).
   */
  ALLOWED_GOOGLE_WORKSPACE_DOMAIN: z.string().min(1, 'ALLOWED_GOOGLE_WORKSPACE_DOMAIN is required'),

  // ── Pinecone ──────────────────────────────────────────────────────────────────
  PINECONE_API_KEY: z.string().min(1, 'PINECONE_API_KEY is required'),
  PINECONE_INDEX_NAME: z.string().min(1, 'PINECONE_INDEX_NAME is required'),
  PINECONE_FACE_INDEX_NAME: z.string().min(1, 'PINECONE_FACE_INDEX_NAME is required').default('crimenet-face-index'),

  // ── Face Recognition Service ──
  FACE_RECOGNITION_SERVICE_URL: z.string().url().default('http://localhost:8001'),

  // 📸 Document Enhancement Service 📸
  DOCUMENT_ENHANCEMENT_SERVICE_URL: z.string().url().default('http://localhost:8002'),

  // 🕵️‍♂️ NER Service 🕵️‍♂️
  NER_SERVICE_URL: z.string().url().default('http://localhost:8000'),

  // ── Internal Service Auth ──
  INTERNAL_SERVICE_KEY: z.string().min(1, 'INTERNAL_SERVICE_KEY is required'),

  // ── OpenAI ───────────────────────────────────────────────────────────────────
  OPENAI_API_KEY: z.string().min(1, 'OPENAI_API_KEY is required'),

  // ── Cloudflare R2 ────────────────────────────────────────────────────────────
  R2_ACCOUNT_ID: z.string().min(1, 'R2_ACCOUNT_ID is required'),
  R2_ACCESS_KEY_ID: z.string().min(1, 'R2_ACCESS_KEY_ID is required'),
  R2_SECRET_ACCESS_KEY: z.string().min(1, 'R2_SECRET_ACCESS_KEY is required'),
  R2_BUCKET_NAME: z.string().min(1, 'R2_BUCKET_NAME is required'),
  R2_PUBLIC_URL: z.string().url().optional(),

  // ── Server ───────────────────────────────────────────────────────────────────
  PORT: z
    .string()
    .optional()
    .default('4000')
    .transform((v) => parseInt(v, 10))
    .pipe(z.number().int().min(1).max(65535)),

  CLIENT_URL: z.string().url('CLIENT_URL must be a valid URL').optional().default('http://localhost:3000'),

  // ── Gateway Auth ─────────────────────────────────────────────────────────────
  GATEWAY_SECRET_TOKEN: z.string().min(1, 'GATEWAY_SECRET_TOKEN is required'),

  // ── Node env ─────────────────────────────────────────────────────────────────
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .optional()
    .default('development'),

  // ── Neo4j ─────────────────────────────────────────────────────────────────────
  NEO4J_URI: z.string().url().optional().default('bolt://localhost:7687'),
  NEO4J_USER: z.string().optional().default('neo4j'),
  NEO4J_PASSWORD: z.string().optional().default('password'),

  // ── LLM Harness (nl-query agentic pipeline) ─────────────────────
  LLM_MAX_RETRIES: z.string().optional().default('2').transform((v) => parseInt(v, 10)).pipe(z.number().int().min(0).max(5)),
  LLM_TIMEOUT_MS: z.string().optional().default('20000').transform((v) => parseInt(v, 10)).pipe(z.number().int().min(1000)),
  RAG_PIPELINE_MODE: z.enum(['legacy', 'agentic']).optional().default('legacy'),

  // ── mem0 (conversational memory for nl-query) ───────────────────
  MEM0_API_KEY: z.string().min(1, 'MEM0_API_KEY is required'),
  MEM0_HOST: z.string().url().optional(),
  RAG_RERANK_ENABLED: stringbool().default(true),
  RAG_RERANK_MODEL: z.string().default('pinecone-rerank-v0'),
  RAG_RERANK_TOP_N: z.coerce.number().int().default(5),

  // ── Hybrid Search ────────────────────────────────────────────────
  PINECONE_HYBRID_INDEX_NAME: z.string().optional(),
  RAG_HYBRID_SEARCH_ENABLED: stringbool().default(false),
  RAG_HYBRID_ALPHA: z.coerce.number().default(0.5),

  // ── New Services & Configs ──────────────────────────────────
  LEDGER_SERVICE_URL: z.string().url().default('http://localhost:3002'),
  
  INNGEST_BASE_URL: z.string().url().optional().default('http://localhost:8288'),
  INNGEST_EVENT_KEY: z.string().optional().default('local'),
  INNGEST_SIGNING_KEY: z.string().optional().default('local'),
  INNGEST_DEV: stringbool().default(true),

  DB_POOL_MAX: z.coerce.number().int().default(10),
  DB_SSL: stringbool().default(false),

  // ── Authorization ─────────────────────────────────────────────────────────────
  // When true, ADMIN role can read/write case content. Default false (separation of duties).
  ADMIN_CASE_ACCESS: stringbool().default(false),
}).superRefine((data, ctx) => {
  if (data.NODE_ENV === 'production') {
    if (!data.INNGEST_EVENT_KEY || data.INNGEST_EVENT_KEY === 'local') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'INNGEST_EVENT_KEY must be a real key in production',
        path: ['INNGEST_EVENT_KEY'],
      });
    }
    if (!data.INNGEST_SIGNING_KEY || data.INNGEST_SIGNING_KEY === 'local') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'INNGEST_SIGNING_KEY must be a real key in production',
        path: ['INNGEST_SIGNING_KEY'],
      });
    }
  }
});

// Parse once — throws a ZodError with a clear message if validation fails.
const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ Invalid environment variables:');
  for (const issue of parsed.error.issues) {
    console.error(`  ${issue.path.join('.')}: ${issue.message}`);
  }
  process.exit(1);
}

export const env = parsed.data;
