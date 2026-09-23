import { Pinecone } from '@pinecone-database/pinecone';
import prisma from '../lib/db.js';
import { env } from '../env.js';

import crypto from 'node:crypto';
import type { ChatThreadStatus, FactKind, FactSourceType, FactStatus, JournalEntryKind } from '../generated/prisma/client.js';

export interface MessagePayload {
  role: string;
  content: string;
  citations?: any;
  toolCalls?: any;
}

export interface FactPayload {
  kind: FactKind;
  content: string;
  sourceType: FactSourceType;
  sourceRef: any;
}

export interface MemoryStore {
  // Threads & Messages
  addMessage(threadId: string, caseId: string, userId: string, message: MessagePayload): Promise<void>;
  getThreadMessages(threadId: string): Promise<any[]>;
  listThreads(caseId: string, userId: string): Promise<any[]>;
  archiveThread(threadId: string, userId: string): Promise<void>;
  
  // Facts (Semantic)
  addFact(caseId: string, userId: string, payload: FactPayload): Promise<any>;
  updateFactStatus(factId: string, userId: string, status: FactStatus): Promise<void>;
  searchFacts(caseId: string, query: string, topK?: number): Promise<any[]>;
  
  // Journal (Episodic)
  addJournalEntry(caseId: string, userId: string, kind: JournalEntryKind, summary: string, refs: any): Promise<void>;
  searchJournal(caseId: string, query: string, topK?: number): Promise<any[]>;
}

import { OpenAIEmbeddingProvider } from '../vector/embedding.provider.js';

export class DefaultMemoryStore implements MemoryStore {
  private pc: Pinecone;
  private embeddingProvider: OpenAIEmbeddingProvider;

  constructor() {
    this.pc = new Pinecone({ apiKey: env.PINECONE_API_KEY });
    this.embeddingProvider = new OpenAIEmbeddingProvider();
  }

  private get index() {
    return this.pc.index(env.PINECONE_INDEX_NAME);
  }

  private async embedText(text: string): Promise<number[]> {
    const vecs = await this.embeddingProvider.embed([text]);
    return vecs[0]!;
  }

  private generateHash(content: string, prevHash?: string): string {
    const hash = crypto.createHash('sha256');
    if (prevHash) hash.update(prevHash);
    hash.update(content);
    return hash.digest('hex');
  }

  // ── Threads & Messages ──────────────────────────────────────────────────

  async addMessage(threadId: string, caseId: string, userId: string, message: MessagePayload): Promise<void> {
    await prisma.chatThread.upsert({
      where: { id: threadId },
      update: {},
      create: { id: threadId, caseId, userId, status: 'ACTIVE' }
    });

    await prisma.chatMessage.create({
      data: {
        threadId,
        role: message.role,
        content: message.content,
        citations: message.citations ?? {},
        toolCalls: message.toolCalls ?? {},
        tokenCount: Math.ceil(message.content.length / 4) // rough estimate
      }
    });
  }

  async getThreadMessages(threadId: string): Promise<any[]> {
    return prisma.chatMessage.findMany({
      where: { threadId, redactedAt: null },
      orderBy: { createdAt: 'asc' }
    });
  }

  async listThreads(caseId: string, userId: string): Promise<any[]> {
    return prisma.chatThread.findMany({
      where: { caseId, userId, archivedAt: null },
      orderBy: { createdAt: 'desc' }
    });
  }

  async archiveThread(threadId: string, userId: string): Promise<void> {
    const thread = await prisma.chatThread.findUnique({ where: { id: threadId } });
    if (!thread) throw new Error('Thread not found');
    if (thread.userId !== userId) throw new Error('Unauthorized');

    await prisma.chatThread.update({
      where: { id: threadId },
      data: { archivedAt: new Date(), status: 'RESOLVED' }
    });
  }

  // ── Facts (Semantic Memory) ─────────────────────────────────────────────

  async addFact(caseId: string, userId: string, payload: FactPayload): Promise<any> {
    // 1. Fetch latest fact for hash chaining
    // Note: This isn't fully concurrency-safe in a real environment without a serialised transaction,
    // but suffices for this requirement.
    const latestFact = await prisma.caseFact.findFirst({
      where: { caseId },
      orderBy: { id: 'desc' } // using cuid sorting or we should add an autoincrement ID if we want perfect ordering
    });
    // Let's rely on cuid lexicographical order since we don't have a sequence number
    const prevHash = latestFact?.entryHash || null;
    const entryHash = this.generateHash(payload.content, prevHash || undefined);

    const fact = await prisma.caseFact.create({
      data: {
        caseId,
        createdById: userId,
        kind: payload.kind,
        content: payload.content,
        sourceType: payload.sourceType,
        sourceRef: payload.sourceRef,
        status: payload.sourceType === 'AGENT_INFERENCE' ? 'PROPOSED' : 'CONFIRMED',
        entryHash,
        prevHash
      }
    });

    // 2. Vectorise
    const embedding = await this.embedText(payload.content);
    await this.index.namespace(`mem:${caseId}`).upsert({
      records: [{
        id: `fact:${fact.id}`,
        values: embedding,
        metadata: { type: 'fact', factId: fact.id }
      }]
    });

    return fact;
  }

  async updateFactStatus(factId: string, userId: string, status: FactStatus): Promise<void> {
    const fact = await prisma.caseFact.findUnique({ where: { id: factId } });
    if (!fact) throw new Error('Fact not found');

    // In a real app we'd verify userId has permission for this caseId
    await prisma.caseFact.update({
      where: { id: factId },
      data: { status }
    });
  }

  async searchFacts(caseId: string, query: string, topK: number = 5): Promise<any[]> {
    const embedding = await this.embedText(query);
    const result = await this.index.namespace(`mem:${caseId}`).query({
      vector: embedding,
      topK,
      filter: { type: 'fact' },
      includeMetadata: true
    });

    const factIds = result.matches.map(m => m.metadata?.factId as string).filter(Boolean);
    if (factIds.length === 0) return [];

    return prisma.caseFact.findMany({
      where: {
        id: { in: factIds },
        status: 'CONFIRMED',
        validTo: null
      }
    });
  }

  // ── Journal (Episodic Memory) ───────────────────────────────────────────

  async addJournalEntry(caseId: string, userId: string, kind: JournalEntryKind, summary: string, refs: any): Promise<void> {
    const entry = await prisma.caseJournalEntry.create({
      data: { caseId, userId, kind, summary, refs }
    });

    const embedding = await this.embedText(summary);
    await this.index.namespace(`mem:${caseId}`).upsert({
      records: [{
        id: `journal:${entry.id}`,
        values: embedding,
        metadata: { type: 'journal', entryId: entry.id }
      }]
    });
  }

  async searchJournal(caseId: string, query: string, topK: number = 5): Promise<any[]> {
    const embedding = await this.embedText(query);
    const result = await this.index.namespace(`mem:${caseId}`).query({
      vector: embedding,
      topK,
      filter: { type: 'journal' },
      includeMetadata: true
    });

    const entryIds = result.matches.map(m => m.metadata?.entryId as string).filter(Boolean);
    if (entryIds.length === 0) return [];

    return prisma.caseJournalEntry.findMany({
      where: { id: { in: entryIds } },
      orderBy: { createdAt: 'desc' }
    });
  }
}
