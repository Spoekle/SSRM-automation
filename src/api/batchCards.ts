/**
 * Native batch card generation.
 *
 * The Rust side fetches map data in chunks of 50 hashes, renders cards
 * concurrently and writes the zip straight to disk, so no image data crosses
 * the IPC bridge.
 */

import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { save } from '@tauri-apps/plugin-dialog';
import type { StarRatings } from '../types';
import { getDefaultSavePath, rememberSaveDir } from '../utils/tauri-api';

export type BatchCardItem =
  | { kind: 'map'; songHash: string; starRatings: StarRatings }
  | { kind: 'reweight'; songHash: string; diff: keyof StarRatings; oldStars: string; newStars: string };

export interface BatchCardResult {
  generated: number;
  failed: { songHash: string; error: string }[];
  cancelled: boolean;
}

interface BatchProgressEvent {
  done: number;
  total: number;
  stage: 'fetching' | 'rendering' | 'saving';
}

const STAGE_TEXT: Record<BatchProgressEvent['stage'], string> = {
  fetching: 'Fetching map data from BeatSaver...',
  rendering: 'Rendering cards',
  saving: 'Writing ZIP file...',
};

/**
 * Ask where to save, then generate all cards natively.
 * Returns null when the user cancels the save dialog.
 */
export async function generateCardsZip(
  items: BatchCardItem[],
  options: {
    defaultName: string;
    useBackground?: boolean;
    onProgress?: (text: string, percent: number) => void;
  }
): Promise<BatchCardResult | null> {
  const outputPath = await save({
    defaultPath: await getDefaultSavePath(options.defaultName),
    filters: [{ name: 'ZIP Archive', extensions: ['zip'] }],
  });
  if (!outputPath) return null;
  await rememberSaveDir(outputPath);

  const unlisten = await listen<BatchProgressEvent>('card-batch-progress', ({ payload }) => {
    const percent = payload.total > 0 ? Math.floor((payload.done / payload.total) * 100) : 0;
    const text =
      payload.stage === 'rendering'
        ? `${STAGE_TEXT.rendering} (${payload.done} / ${payload.total})`
        : STAGE_TEXT[payload.stage];
    options.onProgress?.(text, payload.stage === 'fetching' ? 0 : percent);
  });

  try {
    return await invoke<BatchCardResult>('generate_cards_zip', {
      items,
      useBackground: options.useBackground ?? true,
      outputPath,
    });
  } finally {
    unlisten();
  }
}

/** Stop a running batch (no-op when none is running). */
export function cancelCardBatch(): void {
  invoke('cancel_card_batch').catch(() => undefined);
}

/** One-line summary for alerts, naming a few failed maps (by song name when `nameFor` knows it). */
export function describeBatchResult(
  result: BatchCardResult,
  label: string,
  nameFor?: (songHash: string) => string | undefined
): string {
  if (result.failed.length === 0) {
    return `Saved ${result.generated} ${label} to ZIP!`;
  }
  const sample = result.failed
    .slice(0, 3)
    .map((f) => `${nameFor?.(f.songHash) ?? `${f.songHash.slice(0, 8)}…`} (${f.error})`)
    .join(', ');
  const more = result.failed.length > 3 ? ` and ${result.failed.length - 3} more` : '';
  return `Saved ${result.generated} ${label}; ${result.failed.length} failed: ${sample}${more}`;
}
