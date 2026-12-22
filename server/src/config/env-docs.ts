/**
 * What each setting is for. Typed against the schema, so a new variable cannot be added without
 * saying what it does. `.env.example` is generated from this and the schema defaults.
 */
import type { Env } from './env-schema.js';

export type EnvGroup = 'required' | 'generated' | 'optional';

export interface EnvDoc {
  group: EnvGroup;
  help: string;
  /** Value written to `.env.example` when the schema has no default (local Docker stack). */
  local?: string;
}

const required = (help: string, local?: string): EnvDoc => ({ group: 'required', help, local });
const generated = (help: string): EnvDoc => ({ group: 'generated', help });
const optional = (help: string, local?: string): EnvDoc => ({ group: 'optional', help, local });

export const ENV_DOCS: Record<keyof Env, EnvDoc> = {
  DATABASE_URL: required('Postgres with pgvector.', 'postgresql://crimenet:crimenet@localhost:5432/crimenet'),
  BETTER_AUTH_URL: required('Public URL of the API, used in sign-in redirects.', 'http://localhost:4000'),
  S3_ENDPOINT: required('S3-compatible object storage for evidence.', 'http://localhost:9000'),
  S3_BUCKET: required('Bucket for evidence files.', 'crimenet-evidence'),

  BETTER_AUTH_SECRET: generated('Signs sessions.'),
  INTERNAL_SERVICE_KEY: generated('Shared by the server, the ledger and the Python services.'),
  GATEWAY_SECRET_TOKEN: generated('Shared by the Next.js server and the API.'),
  S3_ACCESS_KEY_ID: generated('Object storage user (use the provider key for R2 or S3).'),
  S3_SECRET_ACCESS_KEY: generated('Object storage password (use the provider secret for R2 or S3).'),
  NEO4J_PASSWORD: generated('Graph database password.'),
  EXPORT_SIGNING_PRIVATE_KEY: generated('Ed25519 key that signs case exports.'),
  WATERMARK_HMAC_SECRET: generated('Derives the invisible watermark in viewed evidence.'),
  COI_PEPPER: generated('Hashes conflict-of-interest identifiers. Never change it once set.'),
  JML_WEBHOOK_SECRET: generated('Signs personnel (joiner, mover, leaver) webhooks.'),

  LLM_API_KEY: optional('Chat, extraction and embeddings. Key of any OpenAI-compatible provider.'),
  LLM_BASE_URL: optional('Set for another OpenAI-compatible endpoint, for example Ollama.'),
  LLM_MODEL_FAST: optional('Model for routine steps.'),
  LLM_MODEL_STRONG: optional('Model for hard steps.'),
  LLM_MAX_RETRIES: optional('Retries per model call.'),
  LLM_TIMEOUT_MS: optional('Timeout per model call.'),
  EMBEDDING_API_KEY: optional('Only if embeddings use a different provider than LLM_API_KEY.'),
  EMBEDDING_BASE_URL: optional('OpenAI-compatible embeddings endpoint.'),
  EMBEDDING_MODEL: optional('Embedding model name, or none if the model provider has no embeddings.'),
  EMBEDDING_DIM: optional('Length of a text embedding.'),

  VECTOR_STORE: optional('pgvector (local, default) or pinecone.'),
  PINECONE_API_KEY: optional('Only for VECTOR_STORE=pinecone. From app.pinecone.io.'),
  PINECONE_INDEX_NAME: optional('Pinecone text index.'),
  PINECONE_FACE_INDEX_NAME: optional('Pinecone face index.'),
  PINECONE_HYBRID_INDEX_NAME: optional('Pinecone dot-product index for hybrid search.'),
  RAG_HYBRID_SEARCH_ENABLED: optional('Keyword plus meaning search (Pinecone only).'),
  RAG_HYBRID_ALPHA: optional('Weight of meaning search in hybrid mode.'),
  RERANKER_PROVIDER: optional('none, pinecone or http.'),
  RERANKER_BASE_URL: optional('Reranker endpoint when RERANKER_PROVIDER=http.'),
  RAG_RERANK_ENABLED: optional('Rerank retrieved passages.'),
  RAG_RERANK_MODEL: optional('Reranker model name.'),
  RAG_RERANK_TOP_N: optional('Passages kept after reranking.'),
  RAG_PIPELINE_MODE: optional('agentic or legacy.'),
  RAG_LONGCONTEXT_TOKENS: optional('Small cases below this size are read whole.'),
  CHAT_RETENTION_DAYS: optional('How long chats are kept.'),
  AGENT_FREE_CYPHER: optional('Lets the model write graph queries. Leave false.'),

  GOOGLE_CLIENT_ID: optional('Google sign-in: OAuth client from console.cloud.google.com.'),
  GOOGLE_CLIENT_SECRET: optional('Google sign-in: client secret.'),
  ALLOWED_GOOGLE_WORKSPACE_DOMAIN: optional('Workspace domain allowed to sign in with Google.'),
  ALLOWED_EMAIL_DOMAINS: optional('Extra allowed email domains, comma separated.'),
  OIDC_ISSUER: optional('Other identity provider: discovery URL.'),
  OIDC_CLIENT_ID: optional('Identity provider client id.'),
  OIDC_CLIENT_SECRET: optional('Identity provider client secret.'),
  OIDC_SCOPES: optional('Identity provider scopes, comma separated.'),
  AUTH_DEV_LOGIN: optional('true adds sample sign-in accounts. Local use only; refused in production.', 'true'),
  AUTH_PROVIDERS: optional('Enabled sign-in providers.'),
  BETTER_AUTH_COOKIE_PREFIX: optional('Cookie name prefix.'),
  REQUIRE_MFA: optional('Require a second factor.'),
  SESSION_MAX_HOURS: optional('Longest session.'),
  SESSION_IDLE_MINUTES: optional('Idle sign-out.'),
  BOOTSTRAP_ADMIN_EMAIL: optional('First administrator, invited on first start.'),
  INVITE_TTL_HOURS: optional('How long an invitation is valid.'),

  CLIENT_URL: optional('Public URL of the web app.'),
  CORS_ORIGINS: optional('Browser origins allowed to call the API.'),
  TRUST_PROXY: optional('Set true behind a reverse proxy.'),
  PORT: optional('API port.'),
  NODE_ENV: optional('development, production or test.'),
  EGRESS_MODE: optional('open, restricted or airgapped.'),
  EGRESS_ALLOWLIST: optional('Extra hosts allowed outbound, comma separated.'),
  EXTERNAL_PROVIDER_ALLOWED_CLASSIFICATIONS: optional('Highest case classification whose text may leave the network: NONE, ROUTINE, SENSITIVE or RESTRICTED.'),
  IN_BOUNDARY_HOSTS: optional('Hosts with a dot in their name that are still inside your network, comma separated.'),

  S3_REGION: optional('Storage region.'),
  S3_FORCE_PATH_STYLE: optional('true for local storage.'),
  S3_SSE: optional('AES256 or aws:kms, to ask the store to encrypt each object. Leave empty for local storage and R2.'),
  S3_PUBLIC_URL: optional('Public base URL of the bucket, if it has one.'),
  CLAMAV_HOST: optional('Virus scanner host.'),

  NEO4J_URI: optional('Graph database address.'),
  NEO4J_USER: optional('Graph database user.'),

  NER_SERVICE_URL: optional('Entity extraction service.'),
  FACE_RECOGNITION_SERVICE_URL: optional('Face service.'),
  DOCUMENT_ANALYSIS_SERVICE_URL: optional('OCR and document service.'),
  LEDGER_SERVICE_URL: optional('Hash-chain ledger service.'),
  FACE_MATCH_ENGINE: optional('opencv_sface or insightface (non-commercial licence).'),
  FACE_MATCH_ENGINE_VERSION: optional('Stored with every face vector.'),
  FACE_EMBEDDING_DIM: optional('128 for opencv_sface, 512 for insightface.'),
  FACE_MODEL_LICENSE_ACK: optional('Set true only after accepting the model licence.'),
  FACE_RESTORE: optional('Face restoration: off or advisory.'),

  INNGEST_BASE_URL: optional('Background job server.'),
  INNGEST_EVENT_KEY: optional('Job event key; a real key in production.'),
  INNGEST_SIGNING_KEY: optional('Job signing key; a real key in production.'),
  INNGEST_DEV: optional('true with the local job server; refused in production.', 'true'),

  DB_POOL_MAX: optional('Database connections.'),
  DB_SSL: optional('true for a hosted database.'),
  ADMIN_CASE_ACCESS: optional('Lets administrators read case content. Leave false.'),

  MULE_THRESHOLD_PASS_THROUGH: optional('Mule score: share of money passed on.'),
  MULE_THRESHOLD_ROUND_AMOUNT: optional('Mule score: share of round amounts.'),
  MULE_THRESHOLD_NIGHT_RATIO: optional('Mule score: share of night transfers.'),
  MULE_THRESHOLD_STRUCTURING_PCT: optional('Mule score: structuring share.'),
  MULE_STRUCTURING_LIMIT: optional('Mule score: reporting limit in rupees.'),

  RETENTION_DRY_RUN: optional('true lists what retention would delete without deleting.'),
  AUDIT_RETENTION_DAYS: optional('How long audit rows are kept.'),
  BLIND_HIT_INCLUDE_RESTRICTED: optional('Include restricted cases in blind cross-case hits.'),
  CROSS_SCOPE_DAILY_BUDGET: optional('Cross-station searches per officer per day.'),
  ACCESS_VIEW_DEFAULT_HOURS: optional('Default length of a view grant.'),
  ACCESS_DOWNLOAD_DEFAULT_HOURS: optional('Default length of a download grant.'),
  SLA_URGENT_MINUTES: optional('Answer time for urgent access requests.'),
  SLA_ROUTINE_MINUTES: optional('Answer time for routine access requests.'),
  EXCLUDE_REQUESTER_CHAIN: optional('Requester and their chain cannot approve.'),
  AUTO_APPROVE_SAME_DISTRICT_VIEW: optional('Auto-approve same-district view requests.'),

  TRIPWIRES_ENABLED: optional('Decoy records; needs legal sign-off first.'),
  DLP_VIEWER_TOKEN_TTL_S: optional('Lifetime of a viewer link.'),
  DLP_BUDGET_INSPECTOR_FILES_DAY: optional('Daily download budget.'),
  DLP_BUDGET_INSPECTOR_MB_DAY: optional('Daily download budget.'),
  DLP_BUDGET_SUPERVISOR_FILES_DAY: optional('Daily download budget.'),
  DLP_BUDGET_SUPERVISOR_MB_DAY: optional('Daily download budget.'),
  DLP_BUDGET_FORENSIC_FILES_DAY: optional('Daily download budget.'),
  DLP_BUDGET_FORENSIC_MB_DAY: optional('Daily download budget.'),
  ACCESS_ALLOWED_CIDRS: optional('Networks allowed to open restricted evidence.'),
  RESTRICTED_REQUIRE_REGISTERED_DEVICE: optional('Registered security key for restricted evidence.'),
  DORMANT_DAYS_THRESHOLD: optional('Days without sign-in before an account is dormant.'),
};

/** Read by Docker Compose and tooling, not by the server schema. */
export const INFRA_DOCS: Record<string, EnvDoc> = {
  DIRECT_URL: optional('Unpooled database URL for migrations on a hosted database.'),
  POSTGRES_PASSWORD: generated('Password of the local Postgres.'),
  LEDGER_DATABASE_URL: optional('Separate database for the ledger service.'),
  LEDGER_EXTERNAL: optional('External anchor for the ledger: none, rfc3161, immudb or nbf.', 'none'),
  CLIENT_PORT: optional('Host port of the web app in Docker.', '3000'),
  API_PORT: optional('Host port of the API in Docker.', '4000'),
  TSA_URL: optional('RFC 3161 timestamp authority for ledger anchoring.'),
  HF_TOKEN: optional('Hugging Face token for gated NER models.'),
};
