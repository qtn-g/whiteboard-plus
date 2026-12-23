import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { INK_SAVE_REST_MS } from '../../src/ink/ink.constants';
import { createInkSaver } from '../../src/ink/ink-save';

const renderSaver = () => {
  const save = vi.fn();
  const isDrawing = vi.fn(() => false);
  const leaving = new AbortController();
  return { isDrawing, leaving, save, saveSoon: createInkSaver({ isDrawing, save, signal: leaving.signal }) };
};

describe('createInkSaver', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('saves once for a run of strokes, when the hand rests', () => {
    const { save, saveSoon } = renderSaver();

    saveSoon();
    vi.advanceTimersByTime(INK_SAVE_REST_MS - 1);
    saveSoon();
    vi.advanceTimersByTime(INK_SAVE_REST_MS - 1);
    expect(save).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);

    expect(save).toHaveBeenCalledTimes(1);
  });

  it('waits for the stroke under way to end', () => {
    const { isDrawing, save, saveSoon } = renderSaver();
    isDrawing.mockReturnValue(true);

    saveSoon();
    vi.advanceTimersByTime(3 * INK_SAVE_REST_MS);
    expect(save).not.toHaveBeenCalled();
    isDrawing.mockReturnValue(false);
    vi.advanceTimersByTime(INK_SAVE_REST_MS);

    expect(save).toHaveBeenCalledTimes(1);
  });

  it('saves nothing later once the app is left', () => {
    const { leaving, save, saveSoon } = renderSaver();

    saveSoon();
    leaving.abort();
    saveSoon();
    vi.advanceTimersByTime(2 * INK_SAVE_REST_MS);

    expect(save).not.toHaveBeenCalled();
  });
});
