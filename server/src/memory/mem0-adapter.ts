import { MemoryClient } from 'mem0ai';
import { env } from '../env.js';
import type { MemoryStore, MessagePayload, FactPayload } from './memory-store.js';
import type { FactStatus, JournalEntryKind } from '../generated/prisma/client.js';

export class Mem0Adapter implements MemoryStore {
  private client: any;

  constructor() {
    if (!env.MEM0_ENABLED) {
      throw new Error('Mem0 is disabled. Enable MEM0_ENABLED in env to use Mem0Adapter.');
    }
    
    this.client = new MemoryClient({
      host: env.MEM0_HOST || 'https://api.mem0.ai',
      apiKey: process.env.MEM0_API_KEY || 'fake-key'
    });
  }

  async addMessage(threadId: string, caseId: string, userId: string, message: MessagePayload): Promise<void> {
    await this.client.add([{ role: message.role, content: message.content }], { user_id: userId, run_id: caseId });
  }

  async getThreadMessages(threadId: string): Promise<any[]> {
    // mem0 doesn't natively expose a way to get threads by threadId easily unless we use their custom API
    // We mock this return for the adapter
    return [];
  }

  async listThreads(caseId: string, userId: string): Promise<any[]> {
    return [];
  }

  async archiveThread(threadId: string, userId: string): Promise<void> {
    // No-op for mem0
  }

  async addFact(caseId: string, userId: string, payload: FactPayload): Promise<any> {
    await this.client.add([{ role: 'user', content: payload.content }], { user_id: userId, run_id: caseId });
    return { id: 'mem0-fact', content: payload.content };
  }

  async updateFactStatus(factId: string, userId: string, status: FactStatus): Promise<void> {
    // No-op
  }

  async searchFacts(caseId: string, query: string, topK: number = 5): Promise<any[]> {
    const res = await this.client.search(query, { run_id: caseId });
    return (res || []).map((r: any) => ({ content: r.memory }));
  }

  async addJournalEntry(caseId: string, userId: string, kind: JournalEntryKind, summary: string, refs: any): Promise<void> {
    await this.client.add([{ role: 'user', content: summary }], { user_id: userId, run_id: caseId });
  }

  async searchJournal(caseId: string, query: string, topK: number = 5): Promise<any[]> {
    const res = await this.client.search(query, { run_id: caseId });
    return (res || []).map((r: any) => ({ summary: r.memory }));
  }
}
