/**
 * Shared, localStorage-backed values.
 *
 * Each key is one in-memory value shared by every component that reads it, so a
 * change in one place (e.g. clearing the loaded map from Settings) shows up
 * everywhere immediately. Values keep the same on-disk format as before
 * (plain strings, "true"/"false", or JSON), so existing user data still loads.
 */

import { useSyncExternalStore } from 'react';
import log from './log';

export interface Codec<T> {
  parse: (raw: string) => T;
  stringify: (value: T) => string;
}

export const codecs = {
  string: { parse: (raw: string) => raw, stringify: (value: string) => value } as Codec<string>,
  boolean: { parse: (raw: string) => raw === 'true', stringify: (value: boolean) => String(value) } as Codec<boolean>,
  json: <T>(): Codec<T> => ({ parse: (raw) => JSON.parse(raw) as T, stringify: (value) => JSON.stringify(value) }),
};

export interface PersistentValue<T> {
  readonly key: string;
  get: () => T;
  set: (value: T) => void;
  /** Remove from storage and fall back to the default value */
  reset: () => void;
  subscribe: (listener: () => void) => () => void;
  /** Re-read from storage (used when another window changes it) */
  reload: () => void;
}

const registry = new Map<string, PersistentValue<unknown>>();

/**
 * Get the shared value for `key`. Calling this again with the same key returns
 * the same instance, so modules can define keys independently.
 */
export function persistent<T>(key: string, codec: Codec<T>, fallback: T): PersistentValue<T> {
  const existing = registry.get(key);
  if (existing) return existing as PersistentValue<T>;

  const read = (): T => {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? fallback : codec.parse(raw);
    } catch (error) {
      log.warn(`Ignoring unreadable stored value for "${key}":`, error);
      return fallback;
    }
  };

  let current = read();
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((listener) => listener());

  const value: PersistentValue<T> = {
    key,
    get: () => current,
    set: (next) => {
      current = next;
      try {
        localStorage.setItem(key, codec.stringify(next));
      } catch (error) {
        log.error(`Failed to save "${key}":`, error);
      }
      emit();
    },
    reset: () => {
      current = fallback;
      try {
        localStorage.removeItem(key);
      } catch {
        // storage unavailable; the in-memory value is still reset
      }
      emit();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    reload: () => {
      current = read();
      emit();
    },
  };

  registry.set(key, value as PersistentValue<unknown>);
  return value;
}

/** React binding: `[value, setValue]`, shared by every component using the same key. */
export function usePersistent<T>(value: PersistentValue<T>): [T, (next: T) => void] {
  const current = useSyncExternalStore(value.subscribe, value.get);
  return [current, value.set];
}

// Keep in sync with changes made in other windows
window.addEventListener('storage', (event) => {
  if (event.key === null) {
    registry.forEach((value) => value.reload());
  } else {
    registry.get(event.key)?.reload();
  }
});
