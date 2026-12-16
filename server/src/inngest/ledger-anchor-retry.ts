import { inngest } from './client.js';
import { retryEvidenceAnchor } from '../ledger/evidence-anchoring.service.js';

export const retryLedgerAnchor = inngest.createFunction(
  { id: 'retry-ledger-anchor', retries: 10, triggers: [{ event: 'ledger.anchor.retry' }] },
  async ({ event, step }) =>
    step.run('anchor', () => retryEvidenceAnchor(String(event.data.resourceId), String(event.data.payloadHash))),
);
