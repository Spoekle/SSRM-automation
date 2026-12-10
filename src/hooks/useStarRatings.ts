/**
 * Star ratings shared across pages and persisted to localStorage.
 * Every caller using the same storage key sees the same ratings.
 */

import { useCallback } from 'react';
import type { StarRatings } from '../types';
import { codecs, persistent, usePersistent } from '../utils/persistentStore';
import { EMPTY_STAR_RATINGS } from '../state/appState';

export interface UseStarRatingsReturn {
    starRatings: StarRatings;
    setStarRatings: (ratings: StarRatings) => void;
    updateRating: (difficulty: keyof StarRatings, value: string) => void;
    resetRatings: () => void;
    hasAnyRating: boolean;
    isLoading: boolean;
}

export function useStarRatings(
    initialRatings: StarRatings = EMPTY_STAR_RATINGS,
    storageKey: string = 'starRatings'
): UseStarRatingsReturn {
    const store = persistent(storageKey, codecs.json<StarRatings>(), initialRatings);
    const [starRatings, setStarRatings] = usePersistent(store);

    const updateRating = useCallback(
        (difficulty: keyof StarRatings, value: string) => store.set({ ...store.get(), [difficulty]: value }),
        [store]
    );

    return {
        starRatings,
        setStarRatings,
        updateRating,
        resetRatings: store.reset,
        hasAnyRating: Object.values(starRatings).some((value) => value !== ''),
        isLoading: false,
    };
}
