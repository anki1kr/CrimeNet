import { describe, expect, it } from 'bun:test';
import { matchProfile } from './header.js';

describe('recognising call record columns', () => {
  it('knows the usual ways the two numbers are headed', async () => {
    for (const [a, b] of [
      ['Calling Number', 'Called Number'],
      ['A Party Number', 'B Party Number'],
      ['Calling No.', 'Called No.'],
    ]) {
      const { suggestedMapping } = await matchProfile([a!, b!, 'Call Date Time', 'Call Duration']);
      expect(Object.keys(suggestedMapping).sort()).toEqual(['aParty', 'bParty', 'callDatetime', 'duration']);
    }
  });
});
