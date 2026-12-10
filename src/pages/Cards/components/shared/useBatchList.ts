/**
 * State for the "batch" list in the card forms: items parsed from an uploaded
 * JSON file, persisted to localStorage, with per-item selection and sorting.
 */

import { useCallback, useMemo, useState } from 'react';
import { storage } from '../../../../utils/storage';

export interface Selectable {
  selected?: boolean;
}

export type SortDirection = 'asc' | 'desc';

export interface UseBatchListOptions<T extends Selectable, S extends string> {
  storageKey: string;
  /** Unique key per item (used for selection and React keys) */
  keyOf: (item: T) => string;
  /** Drops stored entries that don't have the expected shape (e.g. from older versions) */
  isValid: (item: unknown) => item is T;
  comparators: Record<S, (a: T, b: T) => number>;
  initialSort: S;
}

export function useBatchList<T extends Selectable, S extends string>({
  storageKey,
  keyOf,
  isValid,
  comparators,
  initialSort,
}: UseBatchListOptions<T, S>) {
  const [items, setItemsState] = useState<T[]>(() => {
    const stored = storage.get<unknown[]>(storageKey);
    return Array.isArray(stored) ? stored.filter(isValid) : [];
  });
  const [sortBy, setSortBy] = useState<S>(initialSort);
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');

  const setItems = useCallback(
    (next: T[]) => {
      setItemsState(next);
      if (next.length > 0) {
        storage.set(storageKey, next);
      } else {
        storage.remove(storageKey);
      }
    },
    [storageKey]
  );

  const selected = useMemo(() => items.filter((item) => !!item.selected), [items]);
  const allSelected = items.length > 0 && selected.length === items.length;

  const toggle = (key: string) =>
    setItems(items.map((item) => (keyOf(item) === key ? { ...item, selected: !item.selected } : item)));

  const toggleAll = () => {
    const next = !allSelected;
    setItems(items.map((item) => ({ ...item, selected: next })));
  };

  const onSort = (option: S) => {
    if (option === sortBy) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(option);
      setSortDirection('desc');
    }
  };

  const sorted = useMemo(() => {
    const compare = comparators[sortBy];
    const factor = sortDirection === 'asc' ? 1 : -1;
    return [...items].sort((a, b) => factor * compare(a, b));
    // comparators is a static object per form
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, sortBy, sortDirection]);

  return {
    items,
    sorted,
    selected,
    allSelected,
    setItems,
    toggle,
    toggleAll,
    clear: () => setItems([]),
    sortBy,
    sortDirection,
    onSort,
  };
}
