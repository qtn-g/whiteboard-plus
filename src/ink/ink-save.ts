import { INK_SAVE_REST_MS } from './ink.constants';

import type { InkSaverOptions } from '../types/ink-save.types';

/**
 * Saves the ink once the hand rests: writing a full board takes long enough to hold back the next stroke, and
 * handwriting is one short stroke after another. Returns what to call at each change. Whoever leaves the ink saves it at
 * once instead; the save that comes after finds nothing left to write.
 */
export const createInkSaver = ({ isDrawing, save, signal }: InkSaverOptions): (() => void) => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const saveSoon = (): void => {
    clearTimeout(timer);
    if (signal.aborted) {
      return;
    }
    timer = setTimeout(() => (isDrawing() ? saveSoon() : save()), INK_SAVE_REST_MS);
  };
  signal.addEventListener('abort', () => clearTimeout(timer));
  return saveSoon;
};
