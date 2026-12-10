/**
 * Shared "Generate selected" flow for the card forms: ask where to save,
 * render natively, report progress and name the maps that failed.
 */

import { generateCardsZip, describeBatchResult, type BatchCardItem } from '../../../../api/batchCards';
import log from '../../../../utils/log';
import { getErrorMessage } from '../../../../utils/errorHandler';

type AlertFn = (text: string, type: 'success' | 'error' | 'alert' | 'info') => void;

export async function runCardBatch(options: {
  items: BatchCardItem[];
  defaultName: string;
  /** Plural label for messages, e.g. "cards" */
  label: string;
  useBackground?: boolean;
  /** Song name per hash, so failures can be reported by name */
  songNames: Map<string, string>;
  setProgress: (process: string, progress: number, visible: boolean) => void;
  createAlert?: AlertFn;
}): Promise<void> {
  const { items, defaultName, label, useBackground, songNames, setProgress, createAlert } = options;

  try {
    const result = await generateCardsZip(items, {
      defaultName,
      useBackground,
      onProgress: (text, percent) => setProgress(text, percent, true),
    });

    if (!result) return; // save dialog cancelled before anything ran

    if (result.cancelled) {
      createAlert?.(`Generating ${label} was cancelled`, 'info');
      setProgress('', 0, false);
      return;
    }

    setProgress('ZIP file saved!', 100, true);
    createAlert?.(
      describeBatchResult(result, label, (hash) => songNames.get(hash)),
      result.failed.length > 0 ? 'alert' : 'success'
    );
    if (result.failed.length > 0) {
      log.error(`${label} that failed to generate:`, result.failed);
    }
    setTimeout(() => setProgress('', 0, false), 2000);
  } catch (error) {
    log.error(`Error generating ${label}:`, error);
    createAlert?.(`Failed to generate ${label}: ${getErrorMessage(error)}`, 'error');
    setProgress('', 0, false);
  }
}
