/**
 * App-wide persisted settings and working values.
 * Every component using one of these sees the same value and updates live.
 */

import { codecs, persistent } from '../utils/persistentStore';
import { setMapInfoGlobal } from '../hooks/useMapInfo';
import type { StarRatings } from '../types';

export const EMPTY_STAR_RATINGS: StarRatings = { ES: '', NOR: '', HARD: '', EX: '', EXP: '' };

/** BeatSaver map ID last entered in a generator form */
export const mapIdSetting = persistent('mapId', codecs.string, '');
/** Difficulty abbreviation (ES, NOR, HARD, EX, EXP) shared by the card and thumbnail pages */
export const chosenDiffSetting = persistent('chosenDiff', codecs.string, 'ES');
export const starRatingsSetting = persistent('starRatings', codecs.json<StarRatings>(), EMPTY_STAR_RATINGS);
export const oldStarRatingsSetting = persistent('oldStarRatings', codecs.json<StarRatings>(), EMPTY_STAR_RATINGS);
/** Map Card: draw the map cover behind the card */
export const useBackgroundSetting = persistent('useBackground', codecs.boolean, true);
/** Titles: include the song sub-name */
export const useSubnameSetting = persistent('useSubname', codecs.boolean, false);
/** Follow pre-release (dev) builds for updates */
export const devBranchSetting = persistent('useDevelopmentBranch', codecs.boolean, false);
/** Newest stable release tag (without "v"), cached from the last GitHub check */
export const latestStableVersionSetting = persistent('latestStableVersion', codecs.string, '');
export const themeSetting = persistent<'light' | 'dark' | 'system'>(
  'theme',
  {
    // Older versions stored the theme JSON-encoded ("\"dark\""), newer ones as plain text
    parse: (raw) => {
      const value = raw.replace(/^"|"$/g, '');
      return value === 'light' || value === 'dark' ? value : 'system';
    },
    stringify: (value) => value,
  },
  'system'
);

/** Forget the loaded map and everything entered for it, everywhere in the app. */
export function clearLoadedMap(): void {
  setMapInfoGlobal(null);
  mapIdSetting.reset();
  starRatingsSetting.reset();
  oldStarRatingsSetting.reset();
}
