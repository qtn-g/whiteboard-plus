import { describe, expect, it } from 'vitest';

import {
  barPlace,
  carrySelection,
  clampOffset,
  copyOffset,
  copySelection,
  moveTransform,
  recolorSelection,
  removeSelection,
  resizeFactor,
  resizeRange,
  resizeTransform,
  selectByLoop,
  selectionFrame,
  selectionLimits,
  selectionOnScreen,
  selectionPartAt,
  strokeAt,
  strokesInLoop,
  transformPoint,
  transformSelection,
  transformViewport,
} from '../../src/ink/ink-selection';

import type { InkPoint, Stroke } from '../../src/types/ink.types';

/** A square loop from 0, 0 to 100, 100, drawn round as a finger would, its end left open. */
const LOOP: readonly InkPoint[] = [
  [0, 0],
  [100, 0],
  [100, 100],
  [0, 100],
];

/** A straight stroke along y, from one x to another, a point every 10 pixels. */
const along = (y: number, [from, to]: readonly [number, number]): Stroke => ({
  color: '#1f2328',
  points: Array.from({ length: (to - from) / 10 + 1 }, (_, index): InkPoint => [from + index * 10, y]),
  size: 6,
  tool: 'pen',
});

const dot = (point: InkPoint): Stroke => ({ color: '#1f2328', points: [point], size: 6, tool: 'pen' });

describe('strokesInLoop', () => {
  it('takes the strokes with at least half their length inside the loop, and the dots inside it', () => {
    const fullyIn = along(10, [10, 90]);
    const sixtyIn = along(30, [40, 140]);
    const fortyIn = along(50, [60, 160]);
    const out = along(70, [200, 300]);
    const dotIn = dot([50, 90]);
    const dotOut = dot([150, 90]);

    expect(strokesInLoop([fullyIn, sixtyIn, fortyIn, out, dotIn, dotOut], LOOP)).toEqual([fullyIn, sixtyIn, dotIn]);
  });
});

describe('strokeAt', () => {
  it('takes the stroke drawn last within reach of the finger, its width included; none on no ink', () => {
    const first = along(50, [0, 100]);
    const second = along(60, [0, 100]);

    expect(strokeAt([first, second], { point: [50, 55], reach: 16 })).toBe(second);
    expect(strokeAt([first, second], { point: [50, 32], reach: 16 })).toBe(first);
    expect(strokeAt([first, second], { point: [50, 200], reach: 16 })).toBeUndefined();
  });
});

describe('selectByLoop', () => {
  const word = along(50, [20, 80]);
  const other = along(300, [20, 80]);

  it('selects with a tap, a finger lifted within 16 CSS pixels of where it went down, the stroke under it', () => {
    const tap: readonly InkPoint[] = [
      [50, 60],
      [60, 62],
    ];

    expect(selectByLoop([word, other], { points: tap, scale: 1 })).toEqual([word]);
    expect(selectByLoop([word, other], { points: [[50, 200]], scale: 1 })).toEqual([]);
  });

  it('measures a tap in CSS pixels: zoomed in to 200 %, half as far in the ink’s units', () => {
    const wobble: readonly InkPoint[] = [
      [50, 40],
      [50, 50],
    ];

    expect(selectByLoop([word], { points: wobble, scale: 1 })).toEqual([word]);
    // At 200 %, 10 units are 20 CSS pixels: a loop of two points, which takes nothing.
    expect(selectByLoop([word], { points: wobble, scale: 2 })).toEqual([]);
  });

  it('selects with a loop the strokes it takes, and nothing with a loop round no ink', () => {
    expect(selectByLoop([word, other], { points: LOOP, scale: 1 })).toEqual([word]);
    expect(
      selectByLoop([word, other], {
        points: LOOP.map(([x, y]): InkPoint => [x + 500, y]),
        scale: 1,
      }),
    ).toEqual([]);
  });
});

describe('selectionFrame', () => {
  const word = along(50, [20, 80]);

  it('goes round the strokes, their width included, 8 CSS pixels away at any zoom', () => {
    expect(selectionFrame({ scale: 1, selection: [word, dot([40, 90])] })).toEqual({
      bottom: 93 + 8,
      left: 17 - 8,
      right: 83 + 8,
      top: 47 - 8,
    });
    expect(selectionFrame({ scale: 2, selection: [word] })).toEqual({ bottom: 57, left: 13, right: 87, top: 43 });
    expect(selectionFrame({ scale: 0.5, selection: [word] })).toEqual({ bottom: 69, left: 1, right: 99, top: 31 });
  });
});

describe('selectionPartAt', () => {
  const frame = { bottom: 100, left: 0, right: 200, top: 0 };

  it('finds the handle a finger wide round the frame’s bottom right corner, at any zoom, then the frame', () => {
    expect(selectionPartAt({ frame, point: [220, 110], scale: 1 })).toBe('handle');
    expect(selectionPartAt({ frame, point: [195, 95], scale: 1 })).toBe('handle');
    expect(selectionPartAt({ frame, point: [210, 105], scale: 2 })).toBe('handle');
    expect(selectionPartAt({ frame, point: [220, 110], scale: 2 })).toBeUndefined();
    expect(selectionPartAt({ frame, point: [100, 50], scale: 1 })).toBe('frame');
    expect(selectionPartAt({ frame, point: [100, 150], scale: 1 })).toBeUndefined();
  });
});

describe('transformSelection', () => {
  it('moves every selected stroke by the offset, in the ink’s units, the others not, the order kept', () => {
    const first = along(50, [20, 40]);
    const second = along(100, [20, 40]);
    const third = dot([10, 10]);

    const moved = transformSelection(
      { selection: [first, third], strokes: [first, second, third] },
      moveTransform([200, -5]),
    );

    expect(moved.strokes.map((stroke) => stroke.points)).toEqual([
      [
        [220, 45],
        [230, 45],
        [240, 45],
      ],
      second.points,
      [[210, 5]],
    ]);
    expect(moved.strokes[1]).toBe(second);
    expect(moved.selection).toEqual([moved.strokes[0], moved.strokes[2]]);
  });

  it('changes nothing when nothing is selected, or for no move', () => {
    const strokes = [along(50, [20, 40])];

    expect(transformSelection({ selection: [], strokes }, moveTransform([10, 10])).strokes).toBe(strokes);
    expect(transformSelection({ selection: strokes, strokes }, moveTransform([0, 0])).strokes).toBe(strokes);
  });
});

describe('clampOffset', () => {
  const frame = { bottom: 140, left: 40, right: 140, top: 60 };

  it('lets the frame go anywhere on the whiteboard, which has no edge', () => {
    const limits = selectionLimits(undefined);

    expect(clampOffset({ frame, limits, offset: [-100, -100] })).toEqual([-100, -100]);
    expect(clampOffset({ frame, limits, offset: [5000, 3000] })).toEqual([5000, 3000]);
  });

  it('keeps the frame within a page, or a picture, of its size', () => {
    const limits = selectionLimits({ height: 200, width: 300 });

    expect(clampOffset({ frame, limits, offset: [500, 500] })).toEqual([160, 60]);
    expect(clampOffset({ frame, limits, offset: [-500, 20] })).toEqual([-40, 20]);
  });

  it('lets a frame already past an edge move back in, never further out', () => {
    const limits = selectionLimits({ height: 200, width: 300 });
    const past = { bottom: 40, left: -5, right: 40, top: -3 };

    expect(clampOffset({ frame: past, limits, offset: [-10, -10] })).toEqual([0, 0]);
    expect(clampOffset({ frame: past, limits, offset: [10, 10] })).toEqual([10, 10]);
  });
});

describe('resizing', () => {
  // Its box from 17, 47 to 83, 53, 66 units wide: its frame's top left corner at 9, 39 at 100 %.
  const word = along(50, [20, 80]);

  it('scales the selected strokes about a corner, their points and their widths alike', () => {
    const resized = transformSelection({ selection: [word], strokes: [word] }, resizeTransform([9, 39], 2));

    expect(resized.strokes[0]?.points[0]).toEqual([31, 61]);
    expect(resized.strokes[0]?.points.at(-1)).toEqual([151, 61]);
    expect(resized.strokes[0]?.size).toBe(12);
  });

  it('takes the handle’s distance from the corner over what it was when the finger went down, within its range', () => {
    const resize = { origin: [0, 0] as const, reach: 100 };
    const range = { max: 3, min: 0.5 };

    expect(resizeFactor({ ...resize, handle: [120, 160] }, range)).toBe(2);
    expect(resizeFactor({ ...resize, handle: [0, 10] }, range)).toBe(0.5);
    expect(resizeFactor({ ...resize, handle: [600, 0] }, range)).toBe(3);
  });

  it('stops shrinking at a frame of 32 CSS pixels on its longer side, at the zoom now', () => {
    expect(resizeRange({ limits: selectionLimits(undefined), scale: 1, selection: [word] })).toEqual({
      max: Infinity,
      min: 16 / 66,
    });
    expect(resizeRange({ limits: selectionLimits(undefined), scale: 2, selection: [word] }).min).toBe(16 / 132);
  });

  it('does not shrink a selection already smaller, and may still enlarge it', () => {
    expect(resizeRange({ limits: selectionLimits(undefined), scale: 1, selection: [dot([50, 50])] })).toEqual({
      max: Infinity,
      min: 1,
    });
  });

  it('stops enlarging where the frame meets the edge of a page or a picture', () => {
    const range = resizeRange({ limits: selectionLimits({ height: 200, width: 300 }), scale: 1, selection: [word] });

    // The frame's right edge, at 9 + 74 × factor + 8, meets the page's at 300.
    expect(range.max).toBeCloseTo(283 / 74);
  });
});

describe('recolorSelection', () => {
  const pen = along(50, [20, 80]);
  const highlighter: Stroke = { ...along(80, [20, 80]), color: '#1d4ed8', size: 24, tool: 'highlighter' };
  const other = along(300, [20, 80]);

  it('recolours every selected stroke, its tool and width kept, the others not', () => {
    const recolored = recolorSelection(
      { selection: [pen, highlighter], strokes: [pen, highlighter, other] },
      '#dc2626',
    );

    expect(recolored.strokes.map(({ color, size, tool }) => ({ color, size, tool }))).toEqual([
      { color: '#dc2626', size: 6, tool: 'pen' },
      { color: '#dc2626', size: 24, tool: 'highlighter' },
      { color: '#1f2328', size: 6, tool: 'pen' },
    ]);
    expect(recolored.strokes[2]).toBe(other);
    expect(recolored.selection).toEqual(recolored.strokes.slice(0, 2));
  });

  it('changes nothing when the selected strokes all have that colour already', () => {
    const current = { selection: [pen], strokes: [pen, other] };

    expect(recolorSelection(current, '#1f2328')).toBe(current);
  });
});

describe('copySelection', () => {
  it('adds a copy of the selected strokes over the ink, moved by the offset, and selects the copy', () => {
    const first = along(50, [20, 40]);
    const second = along(100, [20, 40]);

    const copied = copySelection({ selection: [first], strokes: [first, second] }, [32, 32]);

    expect(copied.strokes.slice(0, 2)).toEqual([first, second]);
    expect(copied.strokes[2]?.points).toEqual([
      [52, 82],
      [62, 82],
      [72, 82],
    ]);
    expect(copied.selection).toEqual([copied.strokes[2]]);
  });

  it('lands 32 CSS pixels lower and to the right at the zoom now, within the edges', () => {
    const frame = { bottom: 140, left: 40, right: 140, top: 60 };

    expect(copyOffset({ frame, limits: selectionLimits(undefined), scale: 1 })).toEqual([32, 32]);
    expect(copyOffset({ frame, limits: selectionLimits(undefined), scale: 2 })).toEqual([16, 16]);
    expect(copyOffset({ frame, limits: selectionLimits({ height: 150, width: 300 }), scale: 1 })).toEqual([32, 10]);
  });
});

describe('removeSelection', () => {
  it('takes the selected strokes out of the ink, and selects nothing', () => {
    const first = along(50, [20, 40]);
    const second = along(100, [20, 40]);

    expect(removeSelection({ selection: [first], strokes: [first, second] })).toEqual({
      selection: [],
      strokes: [second],
    });
  });
});

describe('carrySelection', () => {
  it('finds the selected strokes again in the ink after a step that replaced them in their places', () => {
    const first = along(50, [20, 40]);
    const second = along(100, [20, 40]);
    const moved = transformSelection({ selection: [second], strokes: [first, second] }, moveTransform([5, 5]));

    expect(carrySelection({ after: moved.strokes, before: [first, second], selection: [second] })).toEqual(
      moved.selection,
    );
  });
});

describe('barPlace', () => {
  /** A pane 800 by 600, its header over the top 80 pixels, the dock over the bottom 100. */
  const room = { bottom: 500, left: 0, right: 800, top: 80 };
  const bar = { height: 60, width: 300 };
  /** Between the buttons that turn a worksheet's page, at their height. */
  const sides = { bottom: 320, left: 72, right: 728, top: 256 };

  it('centres the bar above the frame', () => {
    expect(barPlace({ bar, frame: { bottom: 300, left: 200, right: 400, top: 200 }, room, sides })).toEqual({
      left: 150,
      top: 200 - 12 - 60,
    });
  });

  it('puts it under the frame, clear of the handle, where there is no room above', () => {
    // 140 pixels above it, 80 of them under the header: too few for the bar and its gap.
    expect(barPlace({ bar, frame: { bottom: 200, left: 200, right: 400, top: 140 }, room, sides })).toEqual({
      left: 150,
      top: 200 + 12 + 14,
    });
  });

  it('keeps it clear of the header for a line written beside it', () => {
    expect(barPlace({ bar, frame: { bottom: 50, left: 200, right: 400, top: 30 }, room, sides }).top).toBe(80);
  });

  it('puts it inside the frame, at its top, where there is no room above nor under it', () => {
    expect(barPlace({ bar, frame: { bottom: 430, left: 200, right: 400, top: 120 }, room, sides }).top).toBe(120 + 12);
    expect(barPlace({ bar, frame: { bottom: 560, left: 200, right: 400, top: 20 }, room, sides }).top).toBe(80);
  });

  it('keeps it within what shows of the pane', () => {
    expect(barPlace({ bar, frame: { bottom: 300, left: -100, right: 0, top: 200 }, room, sides }).left).toBe(0);
    expect(barPlace({ bar, frame: { bottom: 300, left: 700, right: 900, top: 200 }, room, sides }).left).toBe(500);
    expect(barPlace({ bar, frame: { bottom: 700, left: 200, right: 400, top: 600 }, room, sides }).top).toBe(440);
  });

  it('goes beside the page buttons at their height only', () => {
    // Above the frame, the bar is from y 268 to 328, level with the buttons; higher up, the pane's edge is free.
    expect(barPlace({ bar, frame: { bottom: 380, left: 10, right: 90, top: 340 }, room, sides }).left).toBe(72);
    expect(barPlace({ bar, frame: { bottom: 240, left: 10, right: 90, top: 200 }, room, sides }).left).toBe(0);
  });

  it('goes over or under the page buttons where it is too wide to go between them', () => {
    const narrow = { ...room, right: 340 };
    const between = { ...sides, right: 268 };
    const small = { bottom: 380, left: 100, right: 200, top: 340 };
    const tall = { bottom: 480, left: 100, right: 200, top: 300 };

    // Level with the buttons above the frame: it goes under it.
    expect(barPlace({ bar, frame: small, room: narrow, sides: between })).toEqual({ left: 0, top: 380 + 12 + 14 });
    // Level with them inside the frame too, and the dock under it: right under the buttons, or over them.
    expect(barPlace({ bar, frame: tall, room: narrow, sides: between })).toEqual({ left: 0, top: 320 });
    expect(barPlace({ bar, frame: tall, room: { ...narrow, bottom: 370 }, sides: between })).toEqual({
      left: 0,
      top: 256 - 60,
    });
  });

  it('starts at the edge of its room when it is wider than it', () => {
    const narrow = { ...room, right: 200 };

    expect(barPlace({ bar, frame: { bottom: 230, left: 50, right: 150, top: 200 }, room: narrow, sides })).toEqual({
      left: 0,
      top: 128,
    });
  });
});

describe('selectionOnScreen', () => {
  const word = along(50, [20, 80]);

  it('places the frame on the screen, 8 CSS pixels round the strokes as the view shows them, moved or resized', () => {
    const viewport = { left: -100, scale: 2, top: 10 };

    expect(selectionOnScreen({ selection: [word], transform: undefined, viewport })).toEqual({
      bottom: 53 * 2 + 10 + 8,
      left: 17 * 2 - 100 - 8,
      right: 83 * 2 - 100 + 8,
      top: 47 * 2 + 10 - 8,
    });
    expect(selectionOnScreen({ selection: [word], transform: moveTransform([10, 0]), viewport }).left).toBe(
      27 * 2 - 100 - 8,
    );
    expect(selectionOnScreen({ selection: [word], transform: resizeTransform([17, 47], 2), viewport }).right).toBe(
      149 * 2 - 100 + 8,
    );
  });
});

describe('transformViewport', () => {
  it('shows the strokes where the transform puts them, through the view', () => {
    const viewport = { left: -100, scale: 2, top: 10 };
    const transform = { factor: 3, offset: [5, 7] as const, origin: [10, 20] as const };
    const seen = transformViewport(viewport, transform);
    const [x, y] = transformPoint(transform, [40, 60]);

    expect(40 * seen.scale + seen.left).toBeCloseTo(x * 2 - 100);
    expect(60 * seen.scale + seen.top).toBeCloseTo(y * 2 + 10);
  });
});
