import { env } from '../env.js';
import { logger } from '../utils/logger.js';

export function runStartupSelfCheck() {
  logger.info('===================================================');
  logger.info('          CRIMENET STARTUP SELF-CHECK');
  logger.info('===================================================');
  
  logger.info(`Egress Mode: ${env.EGRESS_MODE.toUpperCase()}`);
  if (env.EGRESS_ALLOWLIST) {
    logger.info(`Egress Allowlist: ${env.EGRESS_ALLOWLIST}`);
  }
  logger.info(`Max External Classification: ${env.EXTERNAL_PROVIDER_ALLOWED_CLASSIFICATIONS}`);
  logger.info('---------------------------------------------------');

  const printDependency = (name: string, urlOrHost: string | undefined, isExternal: boolean) => {
    const boundaryStr = isExternal ? '⚠️ LEAVES BOUNDARY' : '✅ IN-BOUNDARY';
    logger.info(`- ${name.padEnd(16)} | ${boundaryStr.padEnd(17)} | ${urlOrHost || 'default/managed'}`);
  };

  // Check LLM
  const isLlmExternal = !env.LLM_BASE_URL || env.LLM_BASE_URL.includes('api.openai.com') || env.LLM_BASE_URL.includes('api.anthropic.com');
  printDependency('LLM', env.LLM_BASE_URL, isLlmExternal);

  // Check Embeddings
  const isEmbedExternal = !env.EMBEDDING_BASE_URL || env.EMBEDDING_BASE_URL.includes('api.openai.com') || env.EMBEDDING_BASE_URL.includes('huggingface.co');
  printDependency('Embeddings', env.EMBEDDING_BASE_URL, isEmbedExternal);

  // Check Vector Store
  const isVectorExternal = env.VECTOR_STORE === 'pinecone';
  printDependency('Vector Store', env.VECTOR_STORE, isVectorExternal);

  // Check Reranker
  let isRerankerExternal = false;
  if (env.RERANKER_PROVIDER === 'pinecone') isRerankerExternal = true;
  else if (env.RERANKER_PROVIDER === 'http' && env.RERANKER_BASE_URL && (env.RERANKER_BASE_URL.includes('pinecone') || env.RERANKER_BASE_URL.includes('cohere'))) {
    isRerankerExternal = true;
  }
  printDependency('Reranker', env.RERANKER_PROVIDER, isRerankerExternal);

  // Check Microservices (Assumption: these should ideally be internal, if they are localhost or internal IP they are fine)
  const checkService = (name: string, url: string) => {
    const isExt = !url.includes('localhost') && !url.includes('127.0.0.1') && !url.match(/^(http:\/\/)?10\./) && !url.match(/^(http:\/\/)?192\.168\./) && !url.match(/^(http:\/\/)?172\.(1[6-9]|2[0-9]|3[0-1])\./);
    printDependency(name, url, isExt);
  };
  
  checkService('Face Matching', env.FACE_RECOGNITION_SERVICE_URL);
  checkService('Doc Analysis', env.DOCUMENT_ANALYSIS_SERVICE_URL);
  checkService('NER', env.NER_SERVICE_URL);
  checkService('Ledger', env.LEDGER_SERVICE_URL);

  logger.info('===================================================');
  
  import('../offence/offence-loader.js').then(m => m.loadOffences().catch(e => logger.error('Failed to load offences:', e)));
}
