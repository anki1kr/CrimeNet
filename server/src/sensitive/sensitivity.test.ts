import { describe, it, expect } from 'bun:test';
import { sensitiveMaskMiddleware } from './mask.middleware.js';

describe('Sensitive Identity Protection', () => {
  it('masks identity for sensitive individuals when not unmasked', () => {
    let sentJson: any;
    const req = { session: { unmaskedPersonIds: [] } } as any;
    const res = { 
      json: function(data: any) { sentJson = data; }
    } as any;
    
    let nextCalled = false;
    sensitiveMaskMiddleware(req, res, () => {
      nextCalled = true;
    });

    res.json({
      persons: [
        { id: 'p1', name: 'John', isMinor: false },
        { id: 'p2', name: 'Little Timmy', isMinor: true, phone: '555-1234' }
      ]
    });

    expect(nextCalled).toBeTrue();
    expect(sentJson.persons[0].name).toBe('John');
    expect(sentJson.persons[1].name).toBe('[REDACTED]');
    expect(sentJson.persons[1].phone).toBe('[REDACTED]');
    expect(sentJson.persons[1].isMinor).toBe(true);
  });
});
