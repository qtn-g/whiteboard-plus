import { describe, expect, it } from 'vitest';

import { DEFAULT_INK_SETTINGS, ERASER_RADIUS, INK_COLORS, INK_WIDTHS } from '../../src/ink/ink.constants';
import { extendGesture, finishGesture, startGesture, visibleStrokes } from '../../src/ink/ink-gesture';
import { canUndo, createHistory, undo } from '../../src/ink/ink-history';

import type { InkSettings, Stroke } from '../../src/types/ink.types';

const PEN: InkSettings = { ...DEFAULT_INK_SETTINGS, color: 'red', width: 'thick' };
const ERASER: InkSettings = { ...DEFAULT_INK_SETTINGS, tool: 'eraser' };

const line = (y: number): Stroke => ({
  color: '#000',
  points: [
    [0, y],
    [100, y],
  ],
  size: 6,
  tool: 'pen',
});

describe('ink gestures', () => {
  it('draws a stroke of the chosen colour and width, point by point, as one step to undo', () => {
    const start = startGesture({ point: [1, 1], scale: 1, settings: PEN, strokes: [] });
    const gesture = extendGesture(start, {
      points: [
        [10, 1],
        [20, 1],
      ],
      strokes: [],
    });

    const history = finishGesture(gesture, createHistory());

    expect(history.strokes).toEqual([
      {
        color: INK_COLORS.red,
        points: [
          [1, 1],
          [10, 1],
          [20, 1],
        ],
        size: INK_WIDTHS.thick,
        tool: 'pen',
      },
    ]);
    expect(undo(history).strokes).toEqual([]);
  });

  it('keeps a highlighter wider than a pen of the same width', () => {
    const pen = startGesture({ point: [0, 0], scale: 1, settings: PEN, strokes: [] });
    const highlighter = startGesture({
      point: [0, 0],
      scale: 1,
      settings: { ...PEN, tool: 'highlighter' },
      strokes: [],
    });

    expect(pen.kind === 'draw' && highlighter.kind === 'draw' && highlighter.stroke.size > pen.stroke.size).toBe(true);
  });

  it('sets widths in CSS pixels: on a screen shown at half its size, a stroke is twice as wide in its pixels', () => {
    const gesture = startGesture({ point: [0, 0], scale: 0.5, settings: PEN, strokes: [] });

    expect(gesture.kind === 'draw' && gesture.stroke.size).toBe(INK_WIDTHS.thick * 2);
  });

  it('skips points that add nothing, and gives the same gesture when none is added', () => {
    const start = startGesture({ point: [0, 0], scale: 1, settings: PEN, strokes: [] });

    expect(extendGesture(start, { points: [[0.2, 0.2]], strokes: [] })).toBe(start);
  });

  it('keeps a single tap as a dot', () => {
    const tap = startGesture({ point: [5, 5], scale: 1, settings: PEN, strokes: [] });

    expect(finishGesture(tap, createHistory()).strokes[0]?.points).toEqual([[5, 5]]);
  });

  it('erases the strokes it touches, hides them at once, and removes them as one step to undo', () => {
    const [top, middle, bottom] = [line(0), line(50), line(100)];
    const strokes = [top, middle, bottom];
    const start = startGesture({ point: [10, 0], scale: 1, settings: ERASER, strokes });
    const gesture = extendGesture(start, {
      points: [
        [10, 30],
        [10, 50],
      ],
      strokes,
    });

    expect(visibleStrokes(gesture, strokes)).toEqual([bottom]);
    const history = finishGesture(gesture, createHistory(strokes));
    expect(history.strokes).toEqual([bottom]);
    expect(undo(history).strokes).toEqual(strokes);
  });

  it('erases with a radius set in CSS pixels: on a screen shown at half its size, it reaches twice as far', () => {
    const stroke = line(0);
    const reach = ERASER_RADIUS * 2 + stroke.size / 2;

    const near = startGesture({ point: [10, reach - 1], scale: 0.5, settings: ERASER, strokes: [stroke] });
    const far = startGesture({ point: [10, reach + 1], scale: 0.5, settings: ERASER, strokes: [stroke] });

    expect(near.kind === 'erase' && near.erased.size).toBe(1);
    expect(far.kind === 'erase' && far.erased.size).toBe(0);
  });

  it('changes nothing when the eraser touches nothing', () => {
    const history = createHistory([line(0)]);
    const gesture = startGesture({ point: [10, 500], scale: 1, settings: ERASER, strokes: history.strokes });

    expect(finishGesture(gesture, history)).toBe(history);
    expect(canUndo(finishGesture(gesture, history))).toBe(false);
  });
});
