import type { ParsedQualifiedData, ParsedReweightData } from '../../../types';
import { getDifficultyName, formatStars } from './reweightScriptUtils';
import { deduplicateMaps } from './qualifiedScriptUtils';

export interface ShortsScriptResult {
  top3ShortsScript: string;
  buffsNerfsShortsScript: string;
  combinedShortsScript: string;
}

export const generateTop3ShortsScript = (
  qualifiedMaps: ParsedQualifiedData[],
  month: string
): string => {
  if (!qualifiedMaps || qualifiedMaps.length === 0) {
    return '';
  }

  const sorted = [...deduplicateMaps(qualifiedMaps)].sort((a, b) => b.stars - a.stars);
  const top1 = sorted[0];
  const top2 = sorted[1];
  const top3 = sorted[2];

  const m3Name = top3?.songName || '…';
  const m3Mapper = top3?.levelAuthorName || '…';
  const m3Diff = top3?.difficultyName || getDifficultyName(top3?.difficulty ?? 0);
  const m3Stars = formatStars(top3?.stars);

  const m2Name = top2?.songName || '…';
  const m2Mapper = top2?.levelAuthorName || '…';
  const m2Diff = top2?.difficultyName || getDifficultyName(top2?.difficulty ?? 0);
  const m2Stars = formatStars(top2?.stars);

  const m1Name = top1?.songName || '…';
  const m1Mapper = top1?.levelAuthorName || '…';
  const m1Diff = top1?.difficultyName || getDifficultyName(top1?.difficulty ?? 0);
  const m1Stars = formatStars(top1?.stars);

  const currentMonth = month || 'May';

  return `Top 3 ranked maps

These are the top 3 highest star ranked maps of the scoresaber ${currentMonth} batch!

On number 3 we have ${m3Name} mapped by ${m3Mapper} This ${m3Diff} difficulty will be weighed at ${m3Stars} stars!

The Number 2 highest weighted map is ${m2Name} ${m2Diff} mapped by ${m2Mapper} which is weighed at ${m2Stars} stars!

And the highest map of this batch is the ${m1Diff} difficulty of ${m1Name} mapped by ${m1Mapper} which is weighted at a star rating of ${m1Stars} stars!

Want to see the rest of the ranked maps? Check out the full video linked in the bio!`;
};

export const generateBuffsNerfsShortsScript = (
  reweightMaps: ParsedReweightData[],
  month: string
): string => {
  if (!reweightMaps || reweightMaps.length === 0) {
    return '';
  }

  const nerfedMaps = [...reweightMaps]
    .filter(m => m.change < 0)
    .sort((a, b) => a.change - b.change);

  const buffedMaps = [...reweightMaps]
    .filter(m => m.change > 0)
    .sort((a, b) => b.change - a.change);

  const n3 = nerfedMaps[2];
  const n2 = nerfedMaps[1];
  const n1 = nerfedMaps[0];

  const b3 = buffedMaps[2];
  const b2 = buffedMaps[1];
  const b1 = buffedMaps[0];

  const n3Name = n3?.songName || '…';
  const n3Diff = n3?.difficultyName || getDifficultyName(n3?.difficulty ?? 0);
  const n3Stars = formatStars(n3?.newStars);

  const n2Name = n2?.songName || '…';
  const n2Diff = n2?.difficultyName || getDifficultyName(n2?.difficulty ?? 0);
  const n2Stars = formatStars(n2?.newStars);

  const n1Name = n1?.songName || '…';
  const n1Diff = n1?.difficultyName || getDifficultyName(n1?.difficulty ?? 0);
  const n1Stars = formatStars(n1?.newStars);

  const b3Name = b3?.songName || '…';
  const b3Diff = b3?.difficultyName || getDifficultyName(b3?.difficulty ?? 0);
  const b3Stars = formatStars(b3?.newStars);

  const b2Name = b2?.songName || '…';
  const b2Diff = b2?.difficultyName || getDifficultyName(b2?.difficulty ?? 0);
  const b2Stars = formatStars(b2?.newStars);

  const b1Name = b1?.songName || '…';
  const b1Diff = b1?.difficultyName || getDifficultyName(b1?.difficulty ?? 0);
  const b1Stars = formatStars(b1?.newStars);

  const currentMonth = month || 'May';

  return `Biggest buffs and nerfs
These are the top three biggest buffs and nerfs from the ${currentMonth} batch! 

The third most nerfed map is ${n3Name} ${n3Diff} which was nerfed down to ${n3Stars}

Second is the ${n2Diff} diff of ${n2Name} that’s going down to ${n2Stars}

The most nerfed map is ${n1Name} ${n1Diff}  that went down to ${n1Stars}!

Now for the three most buffed maps. 

The third most buffed map is ${b3Name} ${b3Diff} which went up to ${b3Stars}

Second is ${b2Name} ${b2Diff} that got buffed all the way to ${b2Stars}

Lastly the most buffed map of this batch is ${b1Name} ${b1Diff} that got buffed to ${b1Stars}

Want to see more nerfed and buffed maps? Check out the full video in the link in the bio.`;
};

export const generateCombinedShortsScript = (
  qualifiedMaps: ParsedQualifiedData[],
  reweightMaps: ParsedReweightData[],
  month: string
): string => {
  const top3 = generateTop3ShortsScript(qualifiedMaps, month);
  const buffsNerfs = generateBuffsNerfsShortsScript(reweightMaps, month);

  if (top3 && buffsNerfs) {
    return `${top3}\n\n----------------------------------------\n\n${buffsNerfs}`;
  }
  return top3 || buffsNerfs || '';
};
