import { describe, expect, it } from 'vitest';

import { INK_HISTORY_LIMIT } from '../../src/ink/ink.constants';
import { canRedo, canUndo, clear, commit, createHistory, redo, undo } from '../../src/ink/ink-history';

import type { Stroke } from '../../src/types/ink.types';

const stroke = (x: number): Stroke => ({ color: '#000', points: [[x, 0]], size: 6, tool: 'pen' });

const [A, B, C] = [stroke(1), stroke(2), stroke(3)];

describe('ink history', () => {
  it('starts empty, with nothing to undo or redo', () => {
    const history = createHistory();

    expect(history.strokes).toEqual([]);
    expect([canUndo(history), canRedo(history)]).toEqual([false, false]);
  });

  it('undoes and redoes, step by step', () => {
    const drawn = commit(commit(createHistory(), [A]), [A, B]);

    const undone = undo(drawn);
    expect(undone.strokes).toEqual([A]);
    expect(undo(undone).strokes).toEqual([]);
    expect(redo(undone).strokes).toEqual([A, B]);
    expect([canUndo(undone), canRedo(undone)]).toEqual([true, true]);
  });

  it('loses what was undone once something new is drawn', () => {
    const history = commit(undo(commit(commit(createHistory(), [A]), [A, B])), [A, C]);

    expect(canRedo(history)).toBe(false);
    expect(undo(history).strokes).toEqual([A]);
  });

  it('clears as one step to undo, and does not clear an empty board again', () => {
    const drawn = commit(createHistory(), [A, B]);

    const cleared = clear(drawn);
    expect(cleared.strokes).toEqual([]);
    expect(undo(cleared).strokes).toEqual([A, B]);
    expect(clear(cleared)).toBe(cleared);
  });

  it('gives the same history when nothing changes', () => {
    const history = createHistory([A]);

    expect(commit(history, history.strokes)).toBe(history);
    expect(undo(history)).toBe(history);
    expect(redo(history)).toBe(history);
  });

  it(`keeps the last ${INK_HISTORY_LIMIT} steps`, () => {
    const history = Array.from({ length: INK_HISTORY_LIMIT + 20 }, (_, index) => stroke(index)).reduce(
      (current, next) => commit(current, [...current.strokes, next]),
      createHistory(),
    );

    expect(history.past).toHaveLength(INK_HISTORY_LIMIT);
  });
});
