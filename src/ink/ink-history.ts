import { INK_HISTORY_LIMIT } from './ink.constants';
import { scaleStroke } from './ink-geometry';

import type { InkHistory, Stroke } from '../types/ink.types';

// Pure rules: each takes the history and gives the next one, or the same object when nothing changes.

export const createHistory = (strokes: readonly Stroke[] = []): InkHistory => ({ future: [], past: [], strokes });

/** Makes `strokes` the current ones: undo goes back to the ones before, and what was undone is lost. */
export const commit = (history: InkHistory, strokes: readonly Stroke[]): InkHistory =>
  strokes === history.strokes
    ? history
    : { future: [], past: [...history.past, history.strokes].slice(-INK_HISTORY_LIMIT), strokes };

export const undo = (history: InkHistory): InkHistory => {
  const previous = history.past.at(-1);
  if (!previous) {
    return history;
  }
  return { future: [history.strokes, ...history.future], past: history.past.slice(0, -1), strokes: previous };
};

export const redo = (history: InkHistory): InkHistory => {
  const [next, ...later] = history.future;
  if (!next) {
    return history;
  }
  return { future: later, past: [...history.past, history.strokes], strokes: next };
};

/** Clearing is one step back, like any other: an empty board does not clear again. */
export const clear = (history: InkHistory): InkHistory =>
  history.strokes.length === 0 ? history : commit(history, []);

export const canUndo = (history: InkHistory): boolean => history.past.length > 0;

export const canRedo = (history: InkHistory): boolean => history.future.length > 0;

/**
 * Every step of the history in units `factor` times bigger, undo and redo included. A stroke kept by several steps
 * stays one stroke, so erasing and undoing still find it.
 */
export const scaleHistory = (history: InkHistory, factor: number): InkHistory => {
  const scaled = new Map<Stroke, Stroke>();
  const scale = (strokes: readonly Stroke[]): readonly Stroke[] =>
    strokes.map((stroke) => {
      const known = scaled.get(stroke);
      if (known) {
        return known;
      }
      const next = scaleStroke(stroke, factor);
      scaled.set(stroke, next);
      return next;
    });
  return { future: history.future.map(scale), past: history.past.map(scale), strokes: scale(history.strokes) };
};
