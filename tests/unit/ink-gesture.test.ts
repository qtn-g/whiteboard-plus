import { describe, expect, it } from 'vitest';

import {
  DEFAULT_INK_SETTINGS,
  ERASER_RADIUS,
  INK_COLORS,
  INK_ERASER_ORDER,
  INK_WIDTHS,
} from '../../src/ink/ink.constants';
import {
  extendGesture,
  finishGesture,
  startGesture,
  startSelectionGesture,
  visibleStrokes,
} from '../../src/ink/ink-gesture';
import { canUndo, createHistory, redo, undo } from '../../src/ink/ink-history';
import { selectionLimits } from '../../src/ink/ink-selection';

import type { InkPoint, InkSettings, Stroke } from '../../src/types/ink.types';

const PEN: InkSettings = { ...DEFAULT_INK_SETTINGS, color: 'red', width: 'thick' };
/** "Trait entier": every stroke touched goes, whole. */
const ERASER: InkSettings = { ...DEFAULT_INK_SETTINGS, eraser: 'stroke', tool: 'eraser' };
/** "Par endroits": only the ink the eraser passes over goes. */
const RUBBER: InkSettings = { ...DEFAULT_INK_SETTINGS, eraser: 'part', tool: 'eraser' };

/** How far a cut may stray from the eraser's edge: half a CSS pixel. */
const CUT_TOLERANCE = 0.5;

/** How far a number worked out may stray from the exact one. */
const ROUNDING = 1e-9;

/** A straight stroke along y = 100, from x 0 to x 400, a point every 10 pixels. */
const across = (stroke: Pick<Stroke, 'color' | 'size' | 'tool'>): Stroke => ({
  ...stroke,
  points: Array.from({ length: 41 }, (_, index): InkPoint => [index * 10, 100]),
});

/** A rub from the finger down to the finger up, through the points given, at 100 %. */
const rub = (strokes: readonly Stroke[], [first, ...rest]: readonly InkPoint[]) => {
  const start = startGesture({ point: first ?? [0, 0], scale: 1, settings: RUBBER, strokes });
  return rest.reduce((gesture, point) => extendGesture(gesture, { points: [point], strokes }), start);
};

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

  it.each(INK_ERASER_ORDER)(
    'erases with a radius set in CSS pixels, "%s": on a screen shown at half its size, it reaches twice as far',
    (eraser) => {
      const stroke = line(0);
      const reach = ERASER_RADIUS * 2 + stroke.size / 2;
      const settings: InkSettings = { ...ERASER, eraser };

      const near = startGesture({ point: [50, reach - 1], scale: 0.5, settings, strokes: [stroke] });
      const far = startGesture({ point: [50, reach + 1], scale: 0.5, settings, strokes: [stroke] });

      expect(visibleStrokes(near, [stroke])).not.toEqual([stroke]);
      expect(visibleStrokes(far, [stroke])).toEqual([stroke]);
    },
  );

  it('changes nothing when the eraser touches nothing', () => {
    const history = createHistory([line(0)]);
    const gesture = startGesture({ point: [10, 500], scale: 1, settings: ERASER, strokes: history.strokes });

    expect(finishGesture(gesture, history)).toBe(history);
    expect(canUndo(finishGesture(gesture, history))).toBe(false);
  });

  it('erases along its whole path with "Trait entier": from above a stroke to below it in one step', () => {
    const stroke = line(0);
    const start = startGesture({ point: [50, -100], scale: 1, settings: ERASER, strokes: [stroke] });

    const gesture = extendGesture(start, { points: [[50, 100]], strokes: [stroke] });

    expect(visibleStrokes(gesture, [stroke])).toEqual([]);
  });

  describe('"Par endroits"', () => {
    it.each([
      { color: INK_COLORS.blue, size: INK_WIDTHS.medium, tool: 'pen' },
      { color: INK_COLORS.orange, size: INK_WIDTHS.thick * 4, tool: 'highlighter' },
    ] as const)(
      'rubs across the middle of a $tool stroke, leaving two strokes of its kind, away from the path',
      (kind) => {
        const stroke = across(kind);
        const reach = ERASER_RADIUS + stroke.size / 2;
        const isFar = ([x]: InkPoint): boolean => Math.abs(x - 200) > reach;

        const history = finishGesture(
          rub(
            [stroke],
            [
              [200, 0],
              [200, 200],
            ],
          ),
          createHistory([stroke]),
        );

        expect(history.strokes.map(({ color, size, tool }) => ({ color, size, tool }))).toEqual([kind, kind]);
        const points = history.strokes.flatMap((piece) => piece.points);
        expect(points.every(([x]) => Math.abs(x - 200) >= reach - ROUNDING)).toBe(true);
        expect(points.filter((point) => isFar(point) && stroke.points.includes(point))).toEqual(
          stroke.points.filter(isFar),
        );
      },
    );

    it('cuts on the eraser’s edge, even between two points far apart', () => {
      const stroke: Stroke = {
        color: INK_COLORS.black,
        points: [
          [0, 0],
          [400, 0],
        ],
        size: INK_WIDTHS.medium,
        tool: 'pen',
      };
      const reach = ERASER_RADIUS + stroke.size / 2;

      const [left, right] = visibleStrokes(rub([stroke], [[200, 0]]), [stroke]);

      expect(Math.abs((left?.points.at(-1)?.[0] ?? 0) - (200 - reach))).toBeLessThanOrEqual(CUT_TOLERANCE);
      expect(Math.abs((right?.points[0]?.[0] ?? 0) - (200 + reach))).toBeLessThanOrEqual(CUT_TOLERANCE);
    });

    it('rubs all along its path: from above a stroke to below it in one step, neither point within reach', () => {
      const stroke = across({ color: INK_COLORS.black, size: INK_WIDTHS.medium, tool: 'pen' });

      const gesture = rub(
        [stroke],
        [
          [200, 0],
          [200, 200],
        ],
      );

      expect(visibleStrokes(gesture, [stroke])).toHaveLength(2);
    });

    it('shortens a stroke rubbed at its end, and removes one rubbed all over', () => {
      const stroke = across({ color: INK_COLORS.black, size: INK_WIDTHS.medium, tool: 'pen' });

      const [shorter, ...rest] = visibleStrokes(rub([stroke], [[400, 100]]), [stroke]);
      const all = rub(
        [stroke],
        [
          [0, 100],
          [400, 100],
        ],
      );

      expect(rest).toEqual([]);
      expect(shorter?.points[0]).toEqual([0, 100]);
      expect(shorter?.points.at(-1)?.[0]).toBeCloseTo(400 - ERASER_RADIUS - stroke.size / 2);
      expect(visibleStrokes(all, [stroke])).toEqual([]);
    });

    it('takes a dot it touches whole, and keeps the strokes it does not touch, the same strokes', () => {
      const dot: Stroke = { color: INK_COLORS.black, points: [[100, 0]], size: INK_WIDTHS.thick, tool: 'pen' };
      const [top, bottom] = [line(0), line(300)];

      const left = visibleStrokes(rub([top, dot, bottom], [[100, 10]]), [top, dot, bottom]);

      expect(left).not.toContain(dot);
      expect(left.at(-1)).toBe(bottom);
    });

    it('leaves no crumb: a piece with no length of its own beyond the eraser’s edge goes with the rest', () => {
      const stroke: Stroke = {
        color: INK_COLORS.black,
        points: [
          [0, 0],
          [40, 0],
        ],
        size: INK_WIDTHS.medium,
        tool: 'pen',
      };
      const reach = ERASER_RADIUS + stroke.size / 2;
      // Down on its start, away and back down beside it: half a pixel is left between the two places rubbed.
      const beside = 2 * reach + 0.5;

      const gesture = rub(
        [stroke],
        [
          [0, 0],
          [0, -100],
          [beside, -100],
          [beside, 0],
        ],
      );

      expect(visibleStrokes(gesture, [stroke])).toEqual([]);
    });

    it('shows the ink rubbed out at once, and makes it the ink as one step to undo, then to redo', () => {
      const stroke = across({ color: INK_COLORS.red, size: INK_WIDTHS.medium, tool: 'pen' });
      const before = createHistory([stroke]);

      const gesture = rub(before.strokes, [
        [200, 0],
        [200, 200],
      ]);
      const shown = visibleStrokes(gesture, before.strokes);
      const after = finishGesture(gesture, before);

      expect(shown).toHaveLength(2);
      expect(after.strokes).toEqual(shown);
      expect(undo(after).strokes).toEqual([stroke]);
      expect(redo(undo(after)).strokes).toEqual(shown);
    });

    it('changes nothing, and adds no step, when it rubs over no ink', () => {
      const history = createHistory([line(0)]);

      const gesture = rub(history.strokes, [
        [10, 500],
        [300, 500],
      ]);

      expect(visibleStrokes(gesture, history.strokes)).toBe(history.strokes);
      expect(finishGesture(gesture, history)).toBe(history);
    });

    it('keeps a change made to the ink during a rub: a stroke undone then does not come back', () => {
      const rubbed = across({ color: INK_COLORS.red, size: INK_WIDTHS.medium, tool: 'pen' });
      const drawn = finishGesture(
        extendGesture(startGesture({ point: [0, 500], scale: 1, settings: PEN, strokes: [rubbed] }), {
          points: [[100, 500]],
          strokes: [rubbed],
        }),
        createHistory([rubbed]),
      );
      const start = startGesture({ point: [200, 0], scale: 1, settings: RUBBER, strokes: drawn.strokes });

      // Cmd-Z on the trackpad while the eraser is down: the stroke drawn last leaves the ink.
      const now = undo(drawn);
      const gesture = extendGesture(start, { points: [[200, 200]], strokes: now.strokes });
      const after = finishGesture(gesture, now);

      expect(visibleStrokes(gesture, now.strokes)).toHaveLength(2);
      expect(after.strokes).toHaveLength(2);
      expect(after.strokes.flatMap(({ points }) => points).every(([, y]) => y === 100)).toBe(true);
      expect(undo(after).strokes).toEqual([rubbed]);
    });

    it('rubs a stroke that joins the ink during a rub where it then passes, and keeps the rest of it', () => {
      const first = line(0);
      const joined = across({ color: INK_COLORS.red, size: INK_WIDTHS.medium, tool: 'pen' });
      const before = createHistory([first]);
      const start = startGesture({ point: [300, 300], scale: 1, settings: RUBBER, strokes: before.strokes });

      // A stroke comes back by Cmd-Shift-Z while the eraser is down, then the eraser crosses it.
      const now = createHistory([first, joined]);
      const gesture = extendGesture(start, {
        points: [
          [200, 300],
          [200, 0],
        ],
        strokes: now.strokes,
      });
      const after = finishGesture(gesture, now);

      expect(after.strokes[0]).toBe(first);
      expect(after.strokes.slice(1)).toHaveLength(2);
      expect(after.strokes.slice(1).every(({ color }) => color === INK_COLORS.red)).toBe(true);
    });
  });
});

describe('selection gestures', () => {
  const SELECT: InkSettings = { ...DEFAULT_INK_SETTINGS, tool: 'select' };
  const first = line(50);
  const second = line(200);
  const strokes = [first, second];

  it('draws a loop that leaves nothing: no stroke, no step', () => {
    const start = startGesture({ point: [0, 0], scale: 1, settings: SELECT, strokes });
    const loop = extendGesture(start, {
      points: [
        [100, 0],
        [100, 100],
        [0, 100],
      ],
      strokes,
    });
    const history = createHistory(strokes);

    expect(loop).toMatchObject({
      kind: 'loop',
      points: [
        [0, 0],
        [100, 0],
        [100, 100],
        [0, 100],
      ],
    });
    expect(visibleStrokes(loop, strokes)).toBe(strokes);
    expect(finishGesture(loop, history)).toBe(history);
  });

  it('moves the selection with the finger, hidden from the ink while it moves, as one step to undo', () => {
    const history = createHistory(strokes);
    const start = startSelectionGesture({
      limits: selectionLimits(undefined),
      part: 'frame',
      point: [50, 50],
      scale: 1,
      selection: [first],
    });
    const moved = extendGesture(start, { points: [[250, 60]], strokes });

    expect(visibleStrokes(moved, strokes)).toEqual([second]);
    const after = finishGesture(moved, history);
    expect(after.strokes.map((stroke) => stroke.points)).toEqual([
      [
        [200, 60],
        [300, 60],
      ],
      second.points,
    ]);
    expect(undo(after).strokes).toBe(strokes);
  });

  it('adds no step for a finger that did not move, and stops the frame at a page’s top', () => {
    const history = createHistory(strokes);
    const start = startSelectionGesture({
      limits: selectionLimits({ height: 800, width: 600 }),
      part: 'frame',
      point: [50, 50],
      scale: 1,
      selection: [first],
    });

    expect(finishGesture(start, history)).toBe(history);
    // The frame's top, at 50 − 3 − 8, stops at 0.
    const up = finishGesture(extendGesture(start, { points: [[50, -100]], strokes }), history);
    expect(up.strokes[0]?.points[0]).toEqual([0, 11]);
  });

  it('resizes the selection about its frame’s top left corner, as one step to undo', () => {
    const history = createHistory(strokes);
    // The frame round the first line goes from −11, 39 to 111, 61: its handle at 111, 61.
    const start = startSelectionGesture({
      limits: selectionLimits(undefined),
      part: 'handle',
      point: [111, 61],
      scale: 1,
      selection: [first],
    });
    const resized = extendGesture(start, { points: [[233, 83]], strokes });

    const after = finishGesture(resized, history);
    expect(after.strokes[0]).toMatchObject({
      points: [
        [-11 + 11 * 2, 39 + 11 * 2],
        [-11 + 111 * 2, 39 + 11 * 2],
      ],
      size: 12,
    });
    expect(after.strokes[1]).toBe(second);
  });

  it('resizes by how far the handle goes, wherever in its reach the finger landed: nothing jumps on touch', () => {
    const strokes = [line(50)];
    // The frame goes from −11, 39 to 111, 61. The finger lands 17 pixels left of its handle's centre.
    const start = startSelectionGesture({
      limits: selectionLimits(undefined),
      part: 'handle',
      point: [94, 61],
      scale: 1,
      selection: strokes,
    });
    const factorAt = (point: InkPoint): number | undefined => {
      const gesture = extendGesture(start, { points: [point], strokes });
      return gesture.kind === 'resize' ? gesture.transform.factor : undefined;
    };

    expect(factorAt([94, 61])).toBe(1);
    expect(factorAt([194, 61])).toBeCloseTo(Math.hypot(222, 22) / Math.hypot(122, 22), 9);
  });
});
