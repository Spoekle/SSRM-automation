import { describe, expect, it } from 'vitest';
import { groupQualifiedForCards, isCardBatchMap, maxStars } from '../pages/Cards/utils/cardBatchUtils';
import type { QualifiedJson } from '../types';

const entry = (songHash: string, difficulty: number, stars: number): QualifiedJson => ({
  id: 1,
  songHash,
  songName: `Song ${songHash}`,
  songSubName: '',
  levelAuthorName: 'Mapper',
  difficulty,
  stars,
});

describe('groupQualifiedForCards', () => {
  it('groups difficulties of the same song into one card', () => {
    const result = groupQualifiedForCards([entry('a', 7, 9.5), entry('a', 9, 11.25), entry('b', 1, 2)]);
    expect(result).toHaveLength(2);
    expect(result[0].starRatings).toEqual({ ES: '', NOR: '', HARD: '', EX: '9.5', EXP: '11.25' });
    expect(result[1].starRatings.ES).toBe('2');
  });

  it('skips entries without a hash and unknown difficulties', () => {
    const result = groupQualifiedForCards([entry('a', 4, 5), { ...entry('x', 1, 1), songHash: undefined } as never]);
    expect(result).toHaveLength(1);
    expect(Object.values(result[0].starRatings).every((s) => s === '')).toBe(true);
  });

  it('throws for non-array input', () => {
    expect(() => groupQualifiedForCards({} as never)).toThrow();
  });
});

describe('maxStars', () => {
  it('ignores non-numeric ratings', () => {
    expect(maxStars({ ES: '', NOR: 'Unranked', HARD: '4.2', EX: '7.9', EXP: '' })).toBe(7.9);
    expect(maxStars({ ES: '', NOR: '', HARD: '', EX: '', EXP: '' })).toBe(0);
  });
});

describe('isCardBatchMap', () => {
  it('rejects old/invalid stored entries', () => {
    expect(isCardBatchMap(null)).toBe(false);
    expect(isCardBatchMap({ songHash: 'a' })).toBe(false);
    expect(isCardBatchMap(groupQualifiedForCards([entry('a', 1, 1)])[0])).toBe(true);
  });
});
