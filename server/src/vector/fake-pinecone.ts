import type { VectorStore, VectorRecord, VectorQuery } from '../providers/vector.store.js';

/**
 * In-memory VectorStore implementation for tests.
 * Implements the VectorStore interface so it can replace Pinecone or pgvector.
 */
export class FakeVectorStore implements VectorStore {
  public data: Record<string, Record<string, VectorRecord>> = {};

  private ns(namespace: string): Record<string, VectorRecord> {
    if (!this.data[namespace]) this.data[namespace] = {};
    return this.data[namespace]!;
  }

  async upsert(namespace: string, records: VectorRecord[]): Promise<void> {
    const ns = this.ns(namespace);
    for (const r of records) {
      ns[r.id] = r;
    }
  }

  async query(namespace: string, req: VectorQuery): Promise<VectorRecord[]> {
    const ns = this.ns(namespace);
    const all = Object.values(ns);
    // Simple cosine-ish mock: return all records sorted by first value
    return all.slice(0, req.topK).map(r => ({ ...r, score: 0.9 }));
  }

  async fetch(namespace: string, ids: string[]): Promise<VectorRecord[]> {
    const ns = this.ns(namespace);
    return ids.map(id => ns[id]).filter(Boolean) as VectorRecord[];
  }

  async delete(namespace: string, ids: string[]): Promise<void> {
    const ns = this.ns(namespace);
    for (const id of ids) delete ns[id];
  }

  async stats(namespace: string): Promise<any> {
    const ns = this.ns(namespace);
    return { totalRecordCount: Object.keys(ns).length };
  }
}

/**
 * Fake Pinecone SDK index that enforces SDK 9 argument validation.
 * Used to ensure our PineconeStore wrapper passes { records } / { ids } objects
 * rather than raw arrays.
 */
export class FakePineconeIndex {
  public data: Record<string, Record<string, any>> = {};

  namespace(ns: string) {
    if (!this.data[ns]) this.data[ns] = {};
    const nsData = this.data[ns]!;

    return {
      upsert: async (args: any) => {
        if (Array.isArray(args)) throw new Error('PineconeArgumentError: array passed instead of { records }');
        if (!args || !args.records) throw new Error('PineconeArgumentError: missing records key');
        for (const r of args.records) {
          nsData[r.id] = r;
        }
      },
      fetch: async (args: any) => {
        if (Array.isArray(args)) throw new Error('PineconeArgumentError: array passed instead of { ids }');
        if (!args || !args.ids) throw new Error('PineconeArgumentError: missing ids key');
        const result: any = {};
        for (const id of args.ids) {
          if (nsData[id]) result[id] = nsData[id];
        }
        return { records: result };
      },
      deleteMany: async (args: any) => {
        if (Array.isArray(args)) throw new Error('PineconeArgumentError: array passed instead of { ids }');
        if (!args || !args.ids) throw new Error('PineconeArgumentError: missing ids key');
        for (const id of args.ids) delete nsData[id];
      },
      query: async (_args: any) => {
        return { matches: [] };
      },
      describeIndexStats: async () => {
        return { totalRecordCount: Object.keys(nsData).length };
      }
    };
  }
}
