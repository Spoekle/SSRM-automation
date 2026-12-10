/**
 * "Fetch stars" button logic: look the map up on BeatSaver, then get its
 * current star ratings from ScoreSaber.
 */

import { useState } from 'react';
import { fetchMapData } from '../../../../api/beatsaver';
import { getStarRating } from '../../../../api/scoresaber';
import { handleError } from '../../../../utils/errorHandler';
import type { StarRatings } from '../../../../types';

type AlertFn = (text: string, type: 'success' | 'error' | 'alert' | 'info') => void;

export function useFetchStarRatings(createAlert?: AlertFn) {
  const [isFetching, setIsFetching] = useState(false);
  const [foundName, setFoundName] = useState<string | null>(null);

  const fetchStars = async (mapId: string, onRatings: (ratings: StarRatings) => void) => {
    if (!mapId.trim()) {
      createAlert?.('Please enter a map ID first', 'error');
      return;
    }
    setIsFetching(true);
    try {
      const map = await fetchMapData(mapId.trim());
      setFoundName(map.metadata.songName);
      onRatings(await getStarRating(map.versions[0].hash));
      createAlert?.('Star ratings fetched', 'success');
    } catch (error) {
      setFoundName(null);
      handleError(error, 'fetchStarRatings', createAlert);
    } finally {
      setIsFetching(false);
    }
  };

  return { isFetching, foundName, fetchStars };
}
