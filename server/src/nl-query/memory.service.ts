import { logger } from '../utils/logger.js';
/**
 * Mem0 Conversational & Long-Term Memory Service.
 *
 * CRITICAL SECURITY INVARIANT:
 * This codebase enforces case-based RBAC by namespacing Pinecone vectors per `case-{caseId}`.
 * Mem0 must respect this exact same boundary. Every mem0 call in this file MUST be scoped to
 * BOTH `userId` AND `runId: caseId`. 
 * 
 * If a call is made without `caseId`, it would create a backdoor where an investigator's 
 * conversational memory from Case A could leak into their queries on Case B. Removing `caseId` 
 * from any scoping object here is a security regression, not a refactor.
 */

import { MemoryClient } from 'mem0ai';
import { env } from '../env.js';

const mem0 = new MemoryClient({
  apiKey: env.MEM0_API_KEY,
  // @ts-ignore
  fetch: globalThis.fetch,
  ...(env.MEM0_HOST ? { host: env.MEM0_HOST } : {}),
});

const AGENT_ID = 'crimenet-nl-query';

/**
 * Internal helper to build the rigid case+user scoping object required for every mem0 call.
 * This guarantees we never accidentally omit the case boundary.
 */
function getMemoryScope(caseId: string, userId: string) {
  return {
    userId,
    runId: caseId,
    agentId: AGENT_ID,
  };
}

/**
 * Fetches the short-term thread history for this case+user pair.
 * Caps at the 10 most recent messages (5 turns), returned in oldest-first order.
 * 
 * Note: The mem0ai JS SDK (v3.1.8) does not currently expose a native `.messages()` 
 * method for fetching short-term thread history, though the platform API supports it.
 * We hit the platform API directly and degrade gracefully if unsupported.
 */
export async function getRecentMessages(
  caseId: string, 
  userId: string
): Promise<{ role: 'user' | 'assistant'; content: string }[]> {
  try {
    const scope = getMemoryScope(caseId, userId);
    
    const baseUrl = (env.MEM0_HOST || 'https://api.mem0.ai').replace(/\/$/, '');
    const params = new URLSearchParams();
    params.append('user_id', scope.userId);
    params.append('run_id', scope.runId);
    params.append('agent_id', scope.agentId);

    const res = await fetch(`${baseUrl}/v1/messages/?${params.toString()}`, {
      method: 'GET',
      headers: {
        'Authorization': `Token ${env.MEM0_API_KEY}`,
        'Content-Type': 'application/json',
      }
    });

    if (!res.ok) {
      if (res.status === 404) {
        logger.warn(`[memory-service] /v1/messages API not found, degrading gracefully.`);
        return [];
      }
      throw new Error(`HTTP ${res.status}: ${res.statusText}`);
    }

    const data = (await res.json()) as any;
    const messages = Array.isArray(data) ? data : (data.data || []);
    
    return messages
      .slice(-10)
      .map((msg: any) => ({
        role: msg.role === 'user' ? 'user' : 'assistant',
        content: typeof msg.content === 'string' ? msg.content : JSON.stringify(msg.content)
      }));
  } catch (error) {
    logger.error(error, `[memory-service] Failed to fetch recent messages:`);
    // Degrade gracefully — memory is an enhancement, not a hard dependency
    return [];
  }
}

/**
 * Adds a message to short-term history AND allows mem0's extraction pipeline
 * to handle long-term fact distillation.
 */
export async function addMessage(
  caseId: string,
  userId: string,
  role: 'user' | 'assistant',
  content: string
): Promise<void> {
  try {
    const scope = getMemoryScope(caseId, userId);
    await mem0.add([{ role, content }], scope);
  } catch (error) {
    logger.error(error, `[memory-service] Failed to add message:`);
  }
}

/**
 * Calls mem0's search with the query text, scoped to the case+user pair,
 * and returns the plain text of the top matches for prompt-stuffing.
 */
export async function getRelevantLongTermMemories(
  caseId: string, 
  userId: string, 
  query: string, 
  limit = 5
): Promise<string[]> {
  try {
    const scope = getMemoryScope(caseId, userId);
    // The mem0ai search API requires scoping parameters in a 'filters' object
    const results = await mem0.search(query, {
      topK: limit,
      filters: {
        user_id: scope.userId,
        run_id: scope.runId,
        agent_id: scope.agentId
      }
    });
    
    const memories = results.results || [];
    return memories
      .map((m: any) => m.memory || m.text || '')
      .filter((text: string) => text.trim().length > 0)
      .slice(0, limit);
  } catch (error) {
    logger.error(error, `[memory-service] Failed to search long-term memories:`);
    // Degrade gracefully
    return [];
  }
}

/**
 * Deletes all memories for this case+user pair.
 * Useful for "case closed" or "investigator reassigned" cleanup hooks.
 */
export async function clearCaseMemory(caseId: string, userId: string): Promise<void> {
  try {
    const scope = getMemoryScope(caseId, userId);
    await mem0.deleteAll(scope);
  } catch (error) {
    logger.error(error, `[memory-service] Failed to clear case memory:`);
  }
}

