import { describe, expect, it } from 'vitest';
import { formatStars, getDifficultyName, isHighStar, isNotableChange, parseReweightJson } from '../pages/Scripts/utils/reweightScriptUtils';

describe('parseReweightJson', () => {
  it('drops unchanged maps and classifies buffs and nerfs', () => {
    const parsed = parseReweightJson([
      { songHash: 'a', songName: 'A', difficulty: 9, old_stars: 10, new_stars: 11 },
      { songHash: 'b', songName: 'B', difficulty: 7, old_stars: 8, new_stars: 7.5 },
      { songHash: 'c', songName: 'C', difficulty: 5, old_stars: 5, new_stars: 5 },
    ]);
    expect(parsed.map((p) => p.songHash)).toEqual(['a', 'b']);
    expect(parsed[0]).toMatchObject({ changeType: 'buff', change: 1, difficultyName: 'Expert+' });
    expect(parsed[1]).toMatchObject({ changeType: 'nerf', change: -0.5, difficultyName: 'Expert' });
  });

  it('accepts camelCase star fields', () => {
    const [parsed] = parseReweightJson([{ songHash: 'a', difficulty: 1, oldStars: 1, newStars: 2 }]);
    expect(parsed).toMatchObject({ oldStars: 1, newStars: 2, songName: 'Unknown Song' });
  });
});

describe('helpers', () => {
  it('formats difficulty names and stars', () => {
    expect(getDifficultyName(3)).toBe('Normal');
    expect(getDifficultyName(2)).toBe('Unknown');
    expect(formatStars(11.5)).toBe('11.5');
    expect(formatStars(undefined)).toBe('…');
  });

  it('flags high-star and notable changes', () => {
    const [m] = parseReweightJson([{ songHash: 'a', difficulty: 9, old_stars: 11.6, new_stars: 11.62 }]);
    expect(isHighStar(m)).toBe(true);
    expect(isNotableChange(m)).toBe(false);
  });
});
