import { describe, expect, it } from 'vitest';

import { arcCircle } from '../../src/ink/arc-outline';
import {
  boardUsed,
  composeViewports,
  cutStroke,
  fitContain,
  IDENTITY_VIEWPORT,
  isInsideLoop,
  limitBoardView,
  limitView,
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
import { resizeTransform, transformSelection } from '../../src/ink/ink-selection';

import type { InkPoint, InkSize, InkViewport, Stroke } from '../../src/types/ink.types';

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

  describe('of a closed circle, which starts and ends at 500, 300', () => {
    /** A circle round 300, 300, open to 5 cm, a point every degree, its last on its first. */
    const circle: Stroke = {
      ...long,
      points: Array.from({ length: 361 }, (_, index) => [
        300 + 200 * Math.cos(((index % 360) * Math.PI) / 180),
        300 + 200 * Math.sin(((index % 360) * Math.PI) / 180),
      ]),
    };

    it('leaves one piece when it is cut once, running through where the circle closed', () => {
      const [piece, ...rest] = cutStroke(circle, { points: [[100, 300]], radius: 16 });

      expect(rest).toEqual([]);
      // From above the cut to below it, by way of the seam, which is one of its points and no longer an end.
      expect(piece?.points[0]?.[1]).toBeLessThan(300);
      expect(piece?.points.at(-1)?.[1]).toBeGreaterThan(300);
      expect(piece?.points.filter(([x, y]) => x === 500 && y === 300)).toHaveLength(1);
    });

    it('leaves as many pieces as it is cut in places', () => {
      const pieces = cutStroke(circle, {
        points: [
          [300, 0],
          [300, 600],
        ],
        radius: 16,
      });

      expect(pieces).toHaveLength(2);
      expect(pieces.filter(({ points }) => points.some(([x]) => x === 500))).toHaveLength(1);
    });

    it('opens where it closed when it is cut there', () => {
      const [piece, ...rest] = cutStroke(circle, { points: [[500, 300]], radius: 16 });

      expect(rest).toEqual([]);
      expect(piece?.points[0]?.[1]).toBeGreaterThan(300);
      expect(piece?.points.at(-1)?.[1]).toBeLessThan(300);
    });
  });

  it('takes a dot whole', () => {
    const dot: Stroke = { ...long, points: [[10, 10]] };

    expect(cutStroke(dot, { points: [[20, 10]], radius: 16 })).toEqual([]);
    expect(cutStroke(dot, { points: [[40, 10]], radius: 16 })).toEqual([dot]);
  });
});

describe('outline', () => {
  it('draws a closed path around a stroke, as wide as its size', () => {
    const outline = strokeOutline(line);
    const ys = outline.map((point) => point[1] ?? 0);

    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(5);
    expect(Math.max(...ys) - Math.min(...ys)).toBeLessThanOrEqual(10.5);
    expect(outlinePath(outline)).toMatch(/^M[\d.,-]+ Q.* T.* Z$/);
  });

  it('reaches the last point, so the ink under way does not trail the finger', () => {
    const quick: Stroke = {
      ...line,
      points: Array.from({ length: 20 }, (_, index): [number, number] => [index * 30, 0]),
    };

    expect(Math.max(...strokeOutline(quick).map((point) => point[0] ?? 0))).toBeGreaterThanOrEqual(19 * 30);
  });

  it('draws a dot for a single tap', () => {
    expect(outlinePath(strokeOutline({ ...line, points: [[5, 5]] }))).not.toBe('');
  });

  describe('of an arc the compass drew', () => {
    /** An arc round 300, 300, open to 5 cm, a point every degree. */
    const arc = (degrees: number, change: Partial<Stroke> = {}): Stroke => ({
      ...line,
      points: Array.from({ length: degrees + 1 }, (_, index) => [
        300 + 200 * Math.cos(((index % 360) * Math.PI) / 180),
        300 + 200 * Math.sin(((index % 360) * Math.PI) / 180),
      ]),
      ...change,
    });

    /** How far the outline is from the arc's centre, for its points in a direction, from the inside out. */
    const crossing = (stroke: Stroke, degrees: number): number[] =>
      strokeOutline(stroke)
        .map(([x = 0, y = 0]) => [x - 300, y - 300] as const)
        .filter(([x, y]) => Math.abs((Math.atan2(y, x) * 180) / Math.PI - degrees) < 1e-6)
        .map(([x, y]) => Math.hypot(x, y))
        .sort((a, b) => a - b);

    it.each(['pen', 'highlighter'] as const)(
      'is as wide all round a circle, where it closes too, with the %s',
      (tool) => {
        const circle = arc(360, { size: 12, tool });

        [0, 1, 2, 90, 179, -1].forEach((degrees) => {
          const widths = crossing(circle, degrees);
          expect(widths[0]).toBeCloseTo(194);
          expect(widths.at(-1)).toBeCloseTo(206);
        });
      },
    );

    it('is as wide all round a circle enlarged with "Sélection" past the compass’s widest opening', () => {
      const circle = arc(360, { size: 12 });
      const { strokes } = transformSelection(
        { selection: [circle], strokes: [circle] },
        resizeTransform([300, 300], 6),
      );
      const [enlarged = circle] = strokes;

      [0, 1, 90, -1].forEach((degrees) => {
        const widths = crossing(enlarged, degrees);
        expect(widths[0]).toBeCloseTo(6 * 194);
        expect(widths.at(-1)).toBeCloseTo(6 * 206);
      });
    });

    it('takes no line ruled at an angle for an arc, enlarged or not', () => {
      const direction = (37 * Math.PI) / 180;
      const ruled = (factor: number): InkPoint[] =>
        Array.from({ length: 60 }, (_, index) => [
          (50 + index * 8 * Math.cos(direction)) * factor,
          (70 + index * 8 * Math.sin(direction)) * factor,
        ]);

      expect(arcCircle(ruled(1))).toBeUndefined();
      expect(arcCircle(ruled(6.3))).toBeUndefined();
    });

    it('keeps to its circle as a path, however many its points: no rounding adds up along it', () => {
      const circle: Stroke = {
        ...arc(360, { size: 12 }),
        points: Array.from({ length: 1441 }, (_, index) => [
          300 + 200 * Math.cos(((index % 1440) * Math.PI) / 720),
          300 + 200 * Math.sin(((index % 1440) * Math.PI) / 720),
        ]),
      };
      const [, start = '', chain = ''] = /^M\S+ Q(.+) T(.+) Z$/u.exec(outlinePath(strokeOutline(circle))) ?? [];
      const pairs = (text: string): (readonly [number, number])[] =>
        text.split(' ').map((pair) => {
          const [x = Number.NaN, y = Number.NaN] = pair.split(',').map(Number);
          return [x, y];
        });
      const [control = [Number.NaN, Number.NaN] as const, end = control] = pairs(start);

      // Each curve of the chain bends towards the last one's bend, mirrored in the point between them.
      const { reaches } = pairs(chain)
        .slice(0, 1400)
        .reduce<{
          readonly bend: readonly [number, number];
          readonly from: readonly [number, number];
          readonly reaches: readonly number[];
        }>(
          ({ bend, from, reaches: before }, to) => {
            const next = [2 * from[0] - bend[0], 2 * from[1] - bend[1]] as const;
            return { bend: next, from: to, reaches: [...before, Math.hypot(next[0] - 300, next[1] - 300)] };
          },
          { bend: control, from: end, reaches: [] },
        );

      expect(Math.max(...reaches.map((reach) => Math.abs(reach - 206)))).toBeLessThan(0.02);
    });

    it('ends round, on either side of the way it goes', () => {
      const quarter = strokeOutline(arc(90, { size: 12 }));

      // It starts at 500, 300, downwards, and ends at 300, 500, leftwards: half its width past each.
      expect(Math.min(...quarter.map(([, y = 0]) => y))).toBeCloseTo(294);
      expect(Math.min(...quarter.map(([x = 0]) => x))).toBeCloseTo(294);
    });

    it('keeps its width once the eraser cut it', () => {
      const [piece] = cutStroke(arc(180, { size: 12 }), { points: [[100, 300]], radius: 16 });
      if (!piece) {
        throw new Error('Nothing left.');
      }

      expect(piece.points.length).toBeLessThan(181);
      expect(crossing(piece, 90).map((width) => Math.round(width * 100) / 100)).toEqual([194, 206]);
    });

    it('shows no mark where a circle closed, once the eraser cut it elsewhere', () => {
      const pieces = cutStroke(arc(360, { size: 12, tool: 'highlighter' }), { points: [[100, 300]], radius: 16 });

      expect(pieces.flatMap((piece) => crossing(piece, 0)).map((width) => Math.round(width * 100) / 100)).toEqual([
        194, 206,
      ]);
    });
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

  it('slides the view, any way', () => {
    expect(moveView({ left: -100, scale: 1, top: -100 }, { ...STILL, pan: [-30, 40] })).toEqual({
      left: -130,
      scale: 1,
      top: -60,
    });
    expect(moveView(IDENTITY_VIEWPORT, { ...STILL, pan: [50, 40] })).toEqual({ left: 50, scale: 1, top: 40 });
  });

  it('zooms from a quarter to four times, no further', () => {
    expect(moveView(IDENTITY_VIEWPORT, { ...STILL, zoom: 10 }).scale).toBe(4);
    expect(moveView(IDENTITY_VIEWPORT, { ...STILL, zoom: 0.01 }).scale).toBe(0.25);
  });
});

describe('limitView', () => {
  const PANE = { height: 600, width: 1000 };

  /** The pane's first screen, on a whiteboard, whose ink reaches no farther; and one whose ink reaches far. */
  const FIRST_SCREEN = PANE;
  const FAR_INK = { height: 2400, width: 3000 };

  /** What of the page shows, from the left and from the top, in CSS pixels. */
  const inView = (
    view: InkViewport,
    { base, page }: { readonly base: InkViewport; readonly page: InkSize },
  ): readonly [number, number] => {
    const { left, scale, top } = composeViewports(base, view);
    return [
      Math.min(PANE.width, left + page.width * scale) - Math.max(0, left),
      Math.min(PANE.height, top + page.height * scale) - Math.max(0, top),
    ];
  };

  it.each([
    [0.25, FIRST_SCREEN],
    [1, FIRST_SCREEN],
    [4, FIRST_SCREEN],
    [0.25, FAR_INK],
    [1, FAR_INK],
    [4, FAR_INK],
  ])('keeps 96 CSS pixels of a whiteboard in view, pushed away as far as it goes, zoomed %d times', (scale, page) => {
    const pushed = limitView({ left: -99_999, scale, top: -99_999 }, { base: IDENTITY_VIEWPORT, box: PANE, page });

    expect(inView(pushed, { base: IDENTITY_VIEWPORT, page })).toEqual([96, 96]);
    expect(pushed.scale).toBe(scale);
  });

  it('never goes past the top left corner, and leaves a view within its limits as it is', () => {
    const limits = { base: IDENTITY_VIEWPORT, box: PANE, page: FIRST_SCREEN };

    expect(limitView({ left: 50, scale: 1, top: 20 }, limits)).toEqual(IDENTITY_VIEWPORT);
    expect(limitView({ left: -904, scale: 1, top: -300 }, limits)).toEqual({ left: -904, scale: 1, top: -300 });
    expect(limitView({ left: -905, scale: 1, top: -300 }, limits)).toEqual({ left: -904, scale: 1, top: -300 });
  });

  it.each([0.25, 1, 4])("keeps a worksheet's page in view within its margins, zoomed %d times", (scale) => {
    // A page of 595 × 842 points, 952 pixels wide between margins of 24, under 96 pixels for the header.
    const base = { left: 24, scale: 1.6, top: 96 };
    const page = { height: 842, width: 595 };

    const pushed = limitView({ left: -99_999, scale, top: -99_999 }, { base, box: PANE, page });
    const pulled = limitView({ left: 99_999, scale, top: 99_999 }, { base, box: PANE, page });

    expect(inView(pushed, { base, page }).map(Math.round)).toEqual([96, 96]);
    expect(pulled).toEqual({ left: 0, scale, top: 0 });
  });

  it('keeps a page smaller than 96 CSS pixels whole in view', () => {
    const page = { height: 200, width: 300 };

    const pushed = limitView({ left: -5000, scale: 0.25, top: -5000 }, { base: IDENTITY_VIEWPORT, box: PANE, page });

    expect(inView(pushed, { base: IDENTITY_VIEWPORT, page })).toEqual([75, 50]);
  });

  it('brings a page zoomed in a narrow pane back over its own margin', () => {
    // At 400 %, the margin alone is 96 pixels wide, in a pane of 150: 96 pixels of the page still show.
    const base = { left: 24, scale: 0.17, top: 96 };
    const limits = { base, box: { height: 600, width: 150 }, page: { height: 842, width: 595 } };

    expect(limitView({ left: 0, scale: 4, top: 0 }, limits).left).toBe(-42);
  });

  it('keeps a view as it was while its pane shows nothing', () => {
    const view = { left: -300, scale: 1, top: -200 };

    expect(
      limitView(view, { base: IDENTITY_VIEWPORT, box: { height: 0, width: 0 }, page: { height: 0, width: 0 } }),
    ).toEqual(view);
  });
});

describe('limitBoardView', () => {
  const box = { height: 600, width: 1000 };
  const stroke = (x: number, y: number): Stroke => ({ color: '#000000', points: [[x, y]], size: 10, tool: 'pen' });

  it.each([0.25, 1, 4])(
    'slides a blank board as far each way, 96 CSS pixels left in view, zoomed %d times',
    (scale) => {
      const limits = { box, used: boardUsed([], box) };

      expect(limitBoardView({ left: 99_999, scale, top: 99_999 }, limits)).toEqual({
        left: 1000 - 96,
        scale,
        top: 600 - 96,
      });
      expect(limitBoardView({ left: -99_999, scale, top: -99_999 }, limits)).toEqual({
        left: 96 - 1000 * scale,
        scale,
        top: 96 - 600 * scale,
      });
    },
  );

  it('goes on past the ink written up and left of the first screen', () => {
    const limits = { box, used: boardUsed([stroke(-795, -495)], box) };

    expect(limitBoardView({ left: 99_999, scale: 1, top: 99_999 }, limits)).toEqual({
      left: 1000 - 96 + 800,
      scale: 1,
      top: 600 - 96 + 500,
    });
  });

  it('leaves a view within its limits, or of a pane that shows nothing, as it is', () => {
    const view = { left: 300, scale: 1, top: -200 };
    const hidden = { height: 0, width: 0 };

    expect(limitBoardView(view, { box, used: boardUsed([], box) })).toEqual(view);
    expect(limitBoardView(view, { box: hidden, used: boardUsed([], hidden) })).toEqual(view);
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
