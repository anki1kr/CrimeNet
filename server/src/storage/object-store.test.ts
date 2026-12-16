/** An upload names server-side encryption only when the operator says the store supports it. */
import { describe, expect, it, mock } from 'bun:test';

const sent: Array<Record<string, unknown>> = [];
mock.module('@aws-sdk/lib-storage', () => ({
  Upload: class {
    constructor(options: { params: Record<string, unknown> }) {
      sent.push(options.params);
    }
    done = async () => ({});
  },
}));

process.env.S3_SSE = '';
const { uploadStream } = await import('./object-store.js');

describe('uploadStream', () => {
  it('sends no encryption header by default, which local storage and R2 refuse', async () => {
    await uploadStream('k', Buffer.from('x'), 'text/plain');
    expect(sent[0]).not.toHaveProperty('ServerSideEncryption');
  });
});
