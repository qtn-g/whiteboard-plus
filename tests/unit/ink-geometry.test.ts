import { describe, expect, it } from 'vitest';

import {
  composeViewports,
  cutStroke,
  fitContain,
  IDENTITY_VIEWPORT,
  isInsideLoop,
  moveView,
  outlinePath,
  rescaleFactor,
  scaleStroke,
  shareInsideLoop,
  strokeHits,
  strokeOutline,
  toInk,
  zoomStep,
} from '../../src/ink/ink-geometry';

import type { InkPoint, Stroke } from '../../src/types/ink.types';

const line: Stroke = {
  color: '#000',
  points: [
    [0, 0],
    [100, 0],
  ],
  size: 10,
  tool: 'pen',
};

describe('fitContain', () => {
  it('fits a wide frame into a box, centred, as object-fit: contain does', () => {
    expect(fitContain({ height: 900, width: 1600 }, { height: 900, width: 800 })).toEqual({
      left: 0,
      scale: 0.5,
      top: 225,
    });
  });

  it('gives the identity where there is nothing to fit, or nowhere to fit it', () => {
    expect(fitContain({ height: 0, width: 0 }, { height: 900, width: 800 })).toBe(IDENTITY_VIEWPORT);
    expect(fitContain({ height: 900, width: 1600 }, { height: 0, width: 0 })).toBe(IDENTITY_VIEWPORT);
  });
});

describe('toInk', () => {
  it('turns a point on the canvas into the ink’s own units, and back with the viewport', () => {
    const viewport = { left: 0, scale: 0.5, top: 225 };

    expect(toInk(viewport, [400, 450])).toEqual([800, 450]);
    expect(toInk(IDENTITY_VIEWPORT, [12, 34])).toEqual([12, 34]);
  });
});

describe('strokeHits', () => {
  it('touches a stroke within the eraser’s radius and half the stroke’s size', () => {
    expect(strokeHits(line, { points: [[50, 12]], radius: 8 })).toBe(true);
    expect(strokeHits(line, { points: [[50, 14]], radius: 8 })).toBe(false);
  });

  it('measures to the segment, not only to its points', () => {
    expect(strokeHits(line, { points: [[50, 0]], radius: 1 })).toBe(true);
  });

  it('touches past a segment’s end only within reach of it', () => {
    expect(strokeHits(line, { points: [[108, 0]], radius: 4 })).toBe(true);
    expect(strokeHits(line, { points: [[110, 0]], radius: 4 })).toBe(false);
  });

  it('touches a dot, a stroke of one point', () => {
    const dot: Stroke = { ...line, points: [[10, 10]] };

    expect(strokeHits(dot, { points: [[16, 10]], radius: 2 })).toBe(true);
    expect(strokeHits(dot, { points: [[20, 10]], radius: 2 })).toBe(false);
  });

  it('touches all along the eraser’s path: from above a stroke to below it in one step', () => {
    const path = {
      points: [
        [50, -100],
        [50, 100],
      ] as const,
      radius: 4,
    };

    expect(strokeHits(line, path)).toBe(true);
    expect(strokeHits({ ...line, points: [[50, 0]] }, path)).toBe(true);
    expect(strokeHits(line, { ...path, points: [path.points[0], [200, -100]] })).toBe(false);
  });
});

describe('cutStroke', () => {
  /** How far a cut may stray from the eraser's edge: half a CSS pixel. */
  const CUT_TOLERANCE = 0.5;

  const long: Stroke = {
    color: '#dc2626',
    points: [
      [0, 0],
      [400, 0],
    ],
    size: 6,
    tool: 'pen',
  };

  it('keeps a stroke it does not touch, the same stroke', () => {
    const [kept, ...rest] = cutStroke(long, { points: [[200, 100]], radius: 16 });

    expect(kept).toBe(long);
    expect(rest).toEqual([]);
  });

  it('cuts on the eraser’s edge, across the whole width of the line, between two points far apart', () => {
    const reach = 16 + long.size / 2;

    const pieces = cutStroke(long, { points: [[200, 0]], radius: 16 });

    expect(pieces.map((piece) => [piece.color, piece.size, piece.tool])).toEqual([
      [long.color, long.size, long.tool],
      [long.color, long.size, long.tool],
    ]);
    const [left, right] = pieces;
    expect(left?.points[0]).toEqual([0, 0]);
    expect(Math.abs((left?.points.at(-1)?.[0] ?? 0) - (200 - reach))).toBeLessThanOrEqual(CUT_TOLERANCE);
    expect(Math.abs((right?.points[0]?.[0] ?? 0) - (200 + reach))).toBeLessThanOrEqual(CUT_TOLERANCE);
    expect(right?.points.at(-1)).toEqual([400, 0]);
  });

  it('cuts a stroke the eraser crossed in one step, though neither point it reported is within reach', () => {
    const pieces = cutStroke(long, {
      points: [
        [200, -100],
        [200, 100],
      ],
      radius: 16,
    });

    expect(pieces).toHaveLength(2);
  });

  it('keeps every point beyond the eraser’s reach, in its order', () => {
    const wavy: Stroke = {
      ...long,
      points: [
        [0, 0],
        [50, 10],
        [100, 0],
        [150, 10],
        [200, 0],
      ],
    };

    const pieces = cutStroke(wavy, { points: [[100, 0]], radius: 16 });

    expect(pieces.flatMap((piece) => piece.points).filter((point) => wavy.points.includes(point))).toEqual([
      [0, 0],
      [50, 10],
      [150, 10],
      [200, 0],
    ]);
  });

  it('shortens a stroke rubbed at its end, and leaves nothing of one rubbed all over', () => {
    const [shorter, ...rest] = cutStroke(long, { points: [[400, 0]], radius: 16 });
    expect(rest).toEqual([]);
    expect(shorter?.points[0]).toEqual([0, 0]);
    expect(shorter?.points.at(-1)?.[0]).toBeCloseTo(400 - 16 - long.size / 2);

    expect(
      cutStroke(long, {
        points: [
          [0, 0],
          [400, 0],
        ],
        radius: 16,
      }),
    ).toEqual([]);
  });

  it('takes a dot whole', () => {
    const dot: Stroke = { ...long, points: [[10, 10]] };

    expect(cutStroke(dot, { points: [[20, 10]], radius: 16 })).toEqual([]);
    expect(cutStroke(dot, { points: [[40, 10]], radius: 16 })).toEqual([dot]);
  });
});

describe('outline', () => {
  it('draws a closed path around a stroke, as wide as its size', () => {
    const outline = strokeOutline(line, true);
    const ys = outline.map((point) => point[1] ?? 0);

    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(5);
    expect(Math.max(...ys) - Math.min(...ys)).toBeLessThanOrEqual(10.5);
    expect(outlinePath(outline)).toMatch(/^M[\d.,-]+ Q.* T.* Z$/);
  });

  it('draws a dot for a single tap', () => {
    expect(outlinePath(strokeOutline({ ...line, points: [[5, 5]] }, true))).not.toBe('');
  });

  it('draws nothing for too few outline points', () => {
    expect(
      outlinePath([
        [0, 0],
        [1, 1],
        [2, 2],
      ]),
    ).toBe('');
  });
});

describe('rescaleFactor', () => {
  it('gives how much the units grew when the picture kept its shape', () => {
    expect(rescaleFactor({ height: 900, width: 1600 }, { height: 1800, width: 3200 })).toBe(2);
    expect(rescaleFactor({ height: 901, width: 1441 }, { height: 1802, width: 2880 })).toBeCloseTo(2880 / 1441);
  });

  it('gives nothing when nothing changed, or when the shape did', () => {
    expect(rescaleFactor({ height: 900, width: 1600 }, { height: 900, width: 1600 })).toBeUndefined();
    expect(rescaleFactor({ height: 900, width: 1600 }, { height: 900, width: 1200 })).toBeUndefined();
    expect(rescaleFactor({ height: 0, width: 0 }, { height: 900, width: 1600 })).toBeUndefined();
  });
});

describe('scaleStroke', () => {
  it('scales the points and the size, in a new stroke', () => {
    const stroke: Stroke = {
      color: '#000',
      points: [
        [1, 2],
        [3, 4],
      ],
      size: 6,
      tool: 'pen',
    };

    expect(scaleStroke(stroke, 0.5)).toEqual({
      ...stroke,
      points: [
        [0.5, 1],
        [1.5, 2],
      ],
      size: 3,
    });
    expect(stroke.size).toBe(6);
  });
});

describe('moveView', () => {
  const STILL = { center: [0, 0], pan: [0, 0], zoom: 1 } as const;

  it("zooms around the gesture's centre, which stays over the same ink", () => {
    const view = { left: -100, scale: 1, top: -50 };

    const zoomed = moveView(view, { ...STILL, center: [200, 100], zoom: 2 });

    expect(zoomed).toEqual({ left: -400, scale: 2, top: -200 });
    expect(toInk(zoomed, [200, 100])).toEqual(toInk(view, [200, 100]));
  });

  it("slides the view, never past the board's top left corner", () => {
    expect(moveView({ left: -100, scale: 1, top: -100 }, { ...STILL, pan: [-30, 40] })).toEqual({
      left: -130,
      scale: 1,
      top: -60,
    });
    expect(moveView(IDENTITY_VIEWPORT, { ...STILL, pan: [50, 50] })).toEqual(IDENTITY_VIEWPORT);
  });

  it('zooms from a quarter to four times, no further', () => {
    expect(moveView(IDENTITY_VIEWPORT, { ...STILL, zoom: 10 }).scale).toBe(4);
    expect(moveView(IDENTITY_VIEWPORT, { ...STILL, zoom: 0.01 }).scale).toBe(0.25);
  });
});

describe('composeViewports', () => {
  it("sees a fitted content through the teacher's view", () => {
    const base = { left: 10, scale: 0.5, top: 20 };
    const view = { left: -100, scale: 2, top: -40 };

    expect(composeViewports(base, view)).toEqual({ left: -80, scale: 1, top: 0 });
    expect(composeViewports(base, IDENTITY_VIEWPORT)).toEqual(base);
  });
});

describe('zoomStep', () => {
  it('goes to the next step in or out, from a step or from between two', () => {
    expect([zoomStep(1, 'in'), zoomStep(1, 'out'), zoomStep(1.2, 'in'), zoomStep(1.2, 'out')]).toEqual([
      1.5, 0.75, 1.5, 1,
    ]);
  });

  it('takes a zoom near a step for the step, and stays at either end', () => {
    expect([zoomStep(0.99, 'in'), zoomStep(4, 'in'), zoomStep(0.25, 'out')]).toEqual([1.5, 4, 0.25]);
  });
});

/** A square loop from 0, 0 to 100, 100, drawn round as a finger would, its end left open. */
const SQUARE_LOOP: readonly InkPoint[] = [
  [0, 0],
  [100, 0],
  [100, 100],
  [0, 100],
];

describe('isInsideLoop', () => {
  it('finds a point inside the loop closed from its end back to its start, and none outside', () => {
    expect(isInsideLoop([50, 50], SQUARE_LOOP)).toBe(true);
    expect(isInsideLoop([150, 50], SQUARE_LOOP)).toBe(false);
    expect(isInsideLoop([50, -10], SQUARE_LOOP)).toBe(false);
  });

  it('finds the inside of a loop with a dent, and nothing inside a loop of fewer than three points', () => {
    const dented: readonly InkPoint[] = [
      [0, 0],
      [100, 0],
      [100, 100],
      [50, 20],
      [0, 100],
    ];

    expect(isInsideLoop([50, 10], dented)).toBe(true);
    expect(isInsideLoop([50, 60], dented)).toBe(false);
    expect(
      isInsideLoop(
        [50, 0],
        [
          [0, 0],
          [100, 0],
        ],
      ),
    ).toBe(false);
  });
});

describe('shareInsideLoop', () => {
  it('measures the share of a line’s length inside the loop', () => {
    const across = (from: number, to: number): readonly InkPoint[] => [
      [from, 50],
      [(from + to) / 2, 50],
      [to, 50],
    ];

    expect(shareInsideLoop(across(10, 90), SQUARE_LOOP)).toBeCloseTo(1);
    expect(shareInsideLoop(across(40, 140), SQUARE_LOOP)).toBeCloseTo(0.6);
    expect(shareInsideLoop(across(-200, 200), SQUARE_LOOP)).toBeCloseTo(0.25);
    expect(shareInsideLoop(across(200, 300), SQUARE_LOOP)).toBe(0);
  });

  it('counts a line that leaves the loop and comes back in only where it is inside', () => {
    const inAndOut: readonly InkPoint[] = [
      [50, 50],
      [150, 50],
      [150, 70],
      [50, 70],
    ];

    expect(shareInsideLoop(inAndOut, SQUARE_LOOP)).toBeCloseTo(100 / 220);
  });

  it('takes a dot, or a line of no length, whole when its point is inside', () => {
    expect(shareInsideLoop([[50, 50]], SQUARE_LOOP)).toBe(1);
    expect(
      shareInsideLoop(
        [
          [50, 50],
          [50, 50],
        ],
        SQUARE_LOOP,
      ),
    ).toBe(1);
    expect(shareInsideLoop([[150, 50]], SQUARE_LOOP)).toBe(0);
  });
});
