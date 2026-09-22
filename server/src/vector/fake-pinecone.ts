import type { VectorStore, VectorRecord, VectorQuery } from './vector-store.js';

export class FakePineconeStore implements VectorStore {
  public records: Record<string, VectorRecord> = {};

  async upsert(namespace: string, records: any): Promise<void> {
    // Assert SDK 9 shape: we expect a call like .upsert({ records: [...] }) to the actual SDK
    // Wait, our implementation wraps this in a method `upsert(namespace, records: VectorRecord[])`.
    // The fake store just simulates our `PineconeStore` or acts as a fake `Pinecone` SDK depending on how it's used.
    // The instructions say: "Tests with a fake Pinecone index that enforces SDK-9 argument validation (assert records / ids keys) plus a contract test that fails if anyone passes an array."
    // So this should fake the *SDK*, or we can just make our `FakePineconeStore` test it internally. Let's make it a fake SDK that our `PineconeStore` could use, OR just a fake store that asserts it.
    throw new Error('Not implemented. Use Fake SDK instead for unit testing.');
  }
  
  async query(namespace: string, req: VectorQuery): Promise<VectorRecord[]> {
    return [];
  }

  async fetch(namespace: string, ids: string[]): Promise<VectorRecord[]> {
    return [];
  }

  async delete(namespace: string, ids: string[]): Promise<void> {}

  async stats(namespace: string): Promise<any> {}
}

export class FakePineconeIndex {
  public data: Record<string, Record<string, any>> = {};

  namespace(ns: string) {
    if (!this.data[ns]) {
      this.data[ns] = {};
    }
    const nsData = this.data[ns];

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

        for (const id of args.ids) {
          delete nsData[id];
        }
      },
      query: async (args: any) => {
        // Mock query returning nothing for now
        return { matches: [] };
      },
      describeIndexStats: async () => {
        return { totalRecordCount: Object.keys(nsData).length };
      }
    };
  }
}
