import { useMemo } from 'react';
import type { ParsedQualifiedData, ParsedReweightData } from '../../../types';
import {
  generateTop3ShortsScript,
  generateBuffsNerfsShortsScript,
  generateCombinedShortsScript
} from '../utils/shortsScriptUtils';

export const useShortsScript = (
  qualifiedMaps: ParsedQualifiedData[],
  reweightMaps: ParsedReweightData[],
  month: string
) => {
  const top3ShortsScript = useMemo(
    () => generateTop3ShortsScript(qualifiedMaps, month),
    [qualifiedMaps, month]
  );

  const buffsNerfsShortsScript = useMemo(
    () => generateBuffsNerfsShortsScript(reweightMaps, month),
    [reweightMaps, month]
  );

  const combinedShortsScript = useMemo(
    () => generateCombinedShortsScript(qualifiedMaps, reweightMaps, month),
    [qualifiedMaps, reweightMaps, month]
  );

  return {
    top3ShortsScript,
    buffsNerfsShortsScript,
    combinedShortsScript
  };
};
