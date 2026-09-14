/**
 * Hardened LLM harness — unified entry point for all OpenAI calls.
 *
 * All language model interactions in the application go through this module
 * to ensure consistent timeouts, retry policies, and structured output parsing.
 * Callers should never instantiate `ChatOpenAI` directly or hand-roll
 * fetch wrappers — use `runStructuredLlm` or `runTextLlm` instead.
 */

import { ChatOpenAI } from '@langchain/openai';
import { PromptTemplate } from '@langchain/core/prompts';
import { StringOutputParser } from '@langchain/core/output_parsers';
import { z } from 'zod';
import { env } from '../env.js';

/**
 * Returns a centrally configured ChatOpenAI instance.
 * Applies API keys, timeouts, and max retry limits from the environment.
 */
export function getHarnessLlm(overrides?: { temperature?: number }) {
  return new ChatOpenAI({
    openAIApiKey: env.OPENAI_API_KEY,
    modelName: 'gpt-4o-mini',
    temperature: overrides?.temperature ?? 0,
    maxRetries: env.LLM_MAX_RETRIES,
    timeout: env.LLM_TIMEOUT_MS,
  });
}

/**
 * Runs a prompt through the hardened LLM and enforces a structured JSON output.
 * 
 * @param prompt  A LangChain PromptTemplate or a raw string template.
 * @param schema  A Zod schema defining the exact output shape required.
 * @param input   The template variables to inject into the prompt.
 * @param context A label for logging to identify the caller (e.g., 'hyde', 'crag-grade').
 */
export async function runStructuredLlm<T>({
  prompt,
  schema,
  input,
  context,
}: {
  prompt: PromptTemplate | string;
  schema: z.ZodType<T>;
  input: Record<string, any>;
  context: string;
}): Promise<T> {
  const llm = getHarnessLlm().withStructuredOutput(schema);
  const promptTemplate =
    typeof prompt === 'string' ? PromptTemplate.fromTemplate(prompt) : prompt;

  try {
    const chain = promptTemplate.pipe(llm);
    return (await chain.invoke(input)) as T;
  } catch (error: any) {
    console.error(`[llm-harness] Error in ${context}:`, error);
    throw error;
  }
}

/**
 * Runs a prompt through the hardened LLM and returns raw text.
 * 
 * @param prompt  A LangChain PromptTemplate or a raw string template.
 * @param input   The template variables to inject into the prompt.
 * @param context A label for logging to identify the caller (e.g., 'hyde-document').
 */
export async function runTextLlm({
  prompt,
  input,
  context,
}: {
  prompt: PromptTemplate | string;
  input: Record<string, any>;
  context: string;
}): Promise<string> {
  const llm = getHarnessLlm();
  const promptTemplate =
    typeof prompt === 'string' ? PromptTemplate.fromTemplate(prompt) : prompt;
  const parser = new StringOutputParser();

  try {
    const chain = promptTemplate.pipe(llm).pipe(parser);
    return await chain.invoke(input);
  } catch (error: any) {
    console.error(`[llm-harness] Error in ${context}:`, error);
    throw error;
  }
}
