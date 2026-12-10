import { describe, expect, it } from 'vitest';
import { describeBatchResult } from '../api/batchCards';

describe('describeBatchResult', () => {
  it('reports success', () => {
    expect(describeBatchResult({ generated: 3, failed: [], cancelled: false }, 'cards')).toBe('Saved 3 cards to ZIP!');
  });

  it('names failed maps by song name when known', () => {
    const failed = ['aaaaaaaaaa', 'bbbbbbbbbb', 'cccccccccc', 'dddddddddd'].map((songHash) => ({ songHash, error: 'HTTP 404' }));
    const text = describeBatchResult({ generated: 1, failed, cancelled: false }, 'cards', (h) => (h.startsWith('a') ? 'Song A' : undefined));
    expect(text).toContain('4 failed');
    expect(text).toContain('Song A (HTTP 404)');
    expect(text).toContain('bbbbbbbb…');
    expect(text).toContain('and 1 more');
  });
});
