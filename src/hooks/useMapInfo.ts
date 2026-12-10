/**
 * Shared map info state with localStorage persistence.
 *
 * One module-level store backs every useMapInfo() caller. Previously each
 * mounted component re-read and JSON-parsed localStorage on every update; now
 * storage is parsed once per external change and all callers share the result.
 */

import { useCallback, useSyncExternalStore } from 'react';
import type { MapInfo } from '../types';
import log from '../utils/log';

const STORAGE_KEY = 'mapInfo';

export interface UseMapInfoReturn {
    mapInfo: MapInfo | null;
    setMapInfo: (info: MapInfo | null) => void;
    clearMapInfo: () => void;
    isLoading: boolean;
}

function readFromStorage(): MapInfo | null {
    try {
        const stored = localStorage.getItem(STORAGE_KEY);
        return stored ? (JSON.parse(stored) as MapInfo) : null;
    } catch (error) {
        log.error('Error loading mapInfo from localStorage:', error);
        return null;
    }
}

let current: MapInfo | null = readFromStorage();
const listeners = new Set<() => void>();

function emit() {
    listeners.forEach((listener) => listener());
}

function reload() {
    current = readFromStorage();
    emit();
}

// Code that writes localStorage directly still dispatches 'mapinfo-updated';
// re-read once here instead of once per mounted component.
window.addEventListener('mapinfo-updated', reload);
window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY || e.key === null) reload();
});

function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

function getSnapshot() {
    return current;
}

export function setMapInfoGlobal(info: MapInfo | null) {
    current = info;
    try {
        if (info) {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(info));
        } else {
            localStorage.removeItem(STORAGE_KEY);
        }
    } catch (error) {
        log.error('Error saving mapInfo to localStorage:', error);
    }
    emit();
}

export function useMapInfo(): UseMapInfoReturn {
    const mapInfo = useSyncExternalStore(subscribe, getSnapshot);

    const setMapInfo = useCallback((info: MapInfo | null) => setMapInfoGlobal(info), []);
    const clearMapInfo = useCallback(() => setMapInfoGlobal(null), []);

    return {
        mapInfo,
        setMapInfo,
        clearMapInfo,
        isLoading: false,
    };
}
