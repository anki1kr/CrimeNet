import { describe, it, expect, mock, beforeEach } from 'bun:test';
import { PineconeStore } from './pinecone.store.js';
import { FakePineconeIndex } from './fake-pinecone.js';

describe('PineconeStore SDK 9 Validation', () => {
  let store: PineconeStore;
  let fakeIndex: FakePineconeIndex;

  beforeEach(() => {
    fakeIndex = new FakePineconeIndex();
    
    // We mock the inner pc.index() calls to return our FakePineconeIndex.namespace()
    // Avoid PineconeConfigurationError by passing dummy key if env is broken, but store does it itself.
    // Let's just mock the Pinecone class completely
    mock.module('@pinecone-database/pinecone', () => {
      return {
        Pinecone: class {
          index() { return fakeIndex; }
        }
      };
    });
    
    store = new PineconeStore('test-index');
    
    (store as any).pc = {
      index: () => fakeIndex
    };
  });

  it('rejects arrays on upsert method directly', async () => {
    // The PineconeStore interface forces `records: VectorRecord[]`
    // but internally it MUST wrap it in `{ records: batch }`.
    // Let's verify our store's upsert correctly formats it and the fake index accepts it.
    
    const validRecords = [{ id: 'vec1', values: [0.1, 0.2], metadata: { chunkId: 'vec1', caseId: 'case-1' } }];
    await store.upsert('ns1', validRecords);

    const data = fakeIndex.data['ns1'];
    expect(data?.['vec1']).toBeDefined();
  });

  it('contract test: fake index throws PineconeArgumentError if array is passed', async () => {
    const ns = fakeIndex.namespace('ns1');
    const records = [{ id: 'vec1', values: [0.1] }];
    
    // Simulate someone bypassing PineconeStore and calling SDK with array
    await expect(ns.upsert(records)).rejects.toThrow('PineconeArgumentError: array passed instead of { records }');
    
    // Simulate someone passing object without records key
    await expect(ns.upsert({ foo: 'bar' })).rejects.toThrow('PineconeArgumentError: missing records key');
  });

  it('fetch wraps correctly and fake index rejects arrays', async () => {
    // 1. Valid fetch via Store
    const ns = fakeIndex.namespace('ns1');
    await ns.upsert({ records: [{ id: 'vec1', values: [0.1, 0.2] }] });

    const results = await store.fetch('ns1', ['vec1']);
    expect(results.length).toBe(1);
    expect(results[0]?.id).toBe('vec1');

    // 2. Direct array fetch throws
    await expect(ns.fetch(['vec1'])).rejects.toThrow('PineconeArgumentError: array passed instead of { ids }');
  });

  it('delete wraps correctly and fake index rejects arrays', async () => {
    // 1. Valid delete via Store
    await store.delete('ns1', ['vec1']);

    // 2. Direct array delete throws
    const ns = fakeIndex.namespace('ns1');
    await expect(ns.deleteMany(['vec1'])).rejects.toThrow('PineconeArgumentError: array passed instead of { ids }');
  });
});
