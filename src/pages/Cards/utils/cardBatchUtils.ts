/**
 * Pure helpers for the card batch lists (kept free of React so they can be unit tested).
 */

import type { QualifiedJson, StarRatings } from '../../../types';

/** Thrown when a JSON export of the other card type is loaded. */
export class WrongExportError extends Error {}

export type DifficultyKey = keyof StarRatings;

/** ScoreSaber difficulty numbers → star rating keys */
export const DIFFICULTY_KEYS: Record<number, DifficultyKey> = { 1: 'ES', 3: 'NOR', 5: 'HARD', 7: 'EX', 9: 'EXP' };

export const DIFFICULTY_LABELS: Record<DifficultyKey, string> = {
  ES: 'Easy',
  NOR: 'Normal',
  HARD: 'Hard',
  EX: 'Expert',
  EXP: 'Expert+',
};

/** One map in the Map Card batch list, with the stars of all its qualified difficulties. */
export interface CardBatchMap {
  songHash: string;
  songName: string;
  songSubName: string;
  levelAuthorName: string;
  starRatings: StarRatings;
  id?: number;
  selected?: boolean;
}

/** True when an entry looks like a reweight export row (old/new stars). */
export function isReweightEntry(entry: unknown): boolean {
  const e = entry as Record<string, unknown> | null;
  return !!e && typeof e === 'object' && ('old_stars' in e || 'oldStars' in e || 'new_stars' in e || 'newStars' in e);
}

/** True when an entry looks like a qualified-maps export row (single stars value). */
export function isQualifiedEntry(entry: unknown): boolean {
  const e = entry as Record<string, unknown> | null;
  return !!e && typeof e === 'object' && typeof e.songHash === 'string' && typeof e.stars === 'number' && !isReweightEntry(e);
}

/** Group a qualified-maps export (one entry per difficulty) into one entry per song. */
export function groupQualifiedForCards(entries: QualifiedJson[]): CardBatchMap[] {
  if (!Array.isArray(entries)) throw new Error('Expected a JSON array of qualified maps');

  if (entries.some(isReweightEntry)) {
    throw new WrongExportError('This is a reweight json, use it on the Reweight Cards page instead');
  }

  const bySong = new Map<string, CardBatchMap>();
  for (const entry of entries) {
    if (!isQualifiedEntry(entry)) continue;
    let map = bySong.get(entry.songHash);
    if (!map) {
      map = {
        songHash: entry.songHash,
        songName: entry.songName ?? 'Unknown Song',
        songSubName: entry.songSubName ?? '',
        levelAuthorName: entry.levelAuthorName ?? 'Unknown Author',
        starRatings: { ES: '', NOR: '', HARD: '', EX: '', EXP: '' },
        id: entry.id,
        selected: false,
      };
      bySong.set(entry.songHash, map);
    }
    const key = DIFFICULTY_KEYS[entry.difficulty];
    if (key && typeof entry.stars === 'number') {
      map.starRatings[key] = entry.stars.toString();
    }
  }
  return [...bySong.values()];
}

/** Highest numeric star rating of a map, 0 when none are numbers. */
export function maxStars(ratings: StarRatings): number {
  const stars = Object.values(ratings)
    .map((value) => parseFloat(value))
    .filter((value) => !Number.isNaN(value));
  return stars.length > 0 ? Math.max(...stars) : 0;
}

export function isCardBatchMap(value: unknown): value is CardBatchMap {
  const map = value as CardBatchMap;
  return !!map && typeof map.songHash === 'string' && !!map.starRatings && typeof map.starRatings === 'object';
}
