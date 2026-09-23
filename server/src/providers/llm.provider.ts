import { env } from '../env.js';
import { ChatOpenAI } from '@langchain/openai';
import { safeFetch } from '../utils/fetch.js';

export interface LLMProvider {
  getHarnessLlm(overrides?: { temperature?: number, useStrongModel?: boolean }): ChatOpenAI;
}

export class DefaultLLMProvider implements LLMProvider {
  getHarnessLlm(overrides?: { temperature?: number, useStrongModel?: boolean }): ChatOpenAI {
    return new ChatOpenAI({
      openAIApiKey: env.LLM_API_KEY,
      configuration: {
        baseURL: env.LLM_BASE_URL,
        fetch: safeFetch
      },
      modelName: overrides?.useStrongModel ? env.LLM_MODEL_STRONG : env.LLM_MODEL_FAST,
      temperature: overrides?.temperature ?? 0,
      maxRetries: env.LLM_MAX_RETRIES,
      timeout: env.LLM_TIMEOUT_MS,
    });
  }
}
