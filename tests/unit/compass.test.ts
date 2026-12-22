import { describe, expect, it } from 'vitest';

import {
  compassGrips,
  compassPartAt,
  moveCompass,
  openingText,
  placeCompass,
  startCompassGesture,
  startSweep,
  sweepPoints,
  turnSweep,
} from '../../src/ink/compass';
import { distance } from '../../src/ink/ink-geometry';

import type { Compass, CompassGesture, CompassSweep } from '../../src/types/compass.types';
import type { InkPoint } from '../../src/types/ink.types';

/** Its point at 0, 0, open to 5 cm, its pencil to the right, at 200, 0. */
const COMPASS: Compass = { angle: 0, opening: 200, origin: [0, 0] };

const at = (degrees: number, reach: number): InkPoint => [
  reach * Math.cos((degrees * Math.PI) / 180),
  reach * Math.sin((degrees * Math.PI) / 180),
];

const directionOf = ([x, y]: InkPoint = [Number.NaN, Number.NaN]): number => (Math.atan2(y, x) * 180) / Math.PI;

/** The compass turned by a finger from its pencil's grip through some directions, 10° at a time at most. */
const sweepThrough = (...stops: readonly number[]): CompassSweep => {
  const start = startSweep({ compass: COMPASS, point: at(0, 238), scale: 1 });
  return stops
    .flatMap((stop, index) => {
      const from = stops[index - 1] ?? 0;
      const count = Math.ceil(Math.abs(stop - from) / 10);
      return Array.from({ length: count }, (_, step) => from + ((stop - from) * (step + 1)) / count);
    })
    .reduce((sweep, degrees) => turnSweep(sweep, at(degrees, 238)), start);
};

/** How far round a stroke goes, in degrees, by its points' own directions: positive clockwise on the screen. */
const turnOf = (points: readonly InkPoint[]): number =>
  points.slice(1).reduce((turn, point, index) => {
    const step = directionOf(point) - directionOf(points[index]);
    return turn + ((((step + 180) % 360) + 360) % 360) - 180;
  }, 0);

describe('placeCompass', () => {
  it('puts its point where it is laid, open to 5 cm at 40 pixels a cm, its pencil to the right', () => {
    expect(placeCompass([500, 400])).toEqual({ angle: 0, opening: 200, origin: [500, 400] });
  });
});

describe('compassPartAt', () => {
  it.each([0.25, 1, 4])('takes each grip by its centre, closed to 1 cm, at a zoom of %d', (scale) => {
    const compass: Compass = { angle: 30, opening: 40, origin: [300, 300] };
    const { draw, move, open } = compassGrips(compass, scale);

    expect([move, draw, open].map((point) => compassPartAt({ compass, point, scale }))).toEqual([
      'move',
      'draw',
      'open',
    ]);
    // A finger's 48 pixels on the screen, from each grip to the next: none lies over another.
    expect(Math.min(distance(move, draw), distance(draw, open)) * scale).toBeGreaterThanOrEqual(48);
  });

  it('lays its grips in line: behind the point, beyond the pencil, and beyond that', () => {
    const { draw, move, open } = compassGrips(COMPASS, 1);

    expect([move, draw, open].every(([, y]) => Math.abs(y) < 1e-9)).toBe(true);
    // No grip covers the point, nor the pencil's tip.
    expect(move[0]).toBeLessThan(-24);
    expect(draw[0]).toBeGreaterThan(200 + 24);
    expect(open[0]).toBeGreaterThan(draw[0]);
  });

  it('takes the arm, 32 pixels wide on the screen, and nothing beside it or inside the circle', () => {
    expect(compassPartAt({ compass: COMPASS, point: [100, 15], scale: 1 })).toBe('arm');
    expect(compassPartAt({ compass: COMPASS, point: [100, 17], scale: 1 })).toBeUndefined();
    expect(compassPartAt({ compass: COMPASS, point: [100, 9], scale: 2 })).toBeUndefined();
    expect(compassPartAt({ compass: COMPASS, point: [100, 60], scale: 1 })).toBeUndefined();
    expect(compassPartAt({ compass: COMPASS, point: [-100, 0], scale: 1 })).toBeUndefined();
  });
});

describe('moveCompass', () => {
  const start: Compass = { angle: 30, opening: 200, origin: [0, 0] };

  it.each(['move', 'arm'] as const)('slides by its %s, its opening and its direction unchanged', (part) => {
    const gesture = startCompassGesture({ compass: start, part, point: [-30, -20], scale: 1 });

    expect(moveCompass(gesture, [20, 30])).toEqual({ angle: 30, opening: 200, origin: [50, 50] });
  });

  /** The grip that opens, taken 7 pixels past its centre and a little beside it. */
  const opening = (scale = 1): { readonly from: InkPoint; readonly gesture: CompassGesture } => {
    const [x] = compassGrips(COMPASS, scale).open;
    const from: InkPoint = [x + 7, 4];
    return { from, gesture: startCompassGesture({ compass: COMPASS, part: 'open', point: from, scale }) };
  };

  const openedTo = (cm: number, scale = 1): number | undefined => {
    const { from, gesture } = opening(scale);
    const reach = Math.hypot(...from) + cm * 40 - 200;
    return moveCompass(gesture, at(directionOf(from), reach))?.opening;
  };

  it('opens and turns with the finger, its point unmoved, with no jump as it is taken off the grip’s centre', () => {
    const { from, gesture } = opening();

    const still = moveCompass(gesture, from);
    expect(still?.opening).toBeCloseTo(200);
    expect(still?.angle).toBeCloseTo(0);
    const moved = moveCompass(gesture, at(directionOf(from) + 70, Math.hypot(...from) + 50));
    expect(moved?.opening).toBeCloseTo(250);
    expect(moved?.angle).toBeCloseTo(70);
    expect(moved?.origin).toEqual([0, 0]);
  });

  it('opens from 1 cm to 20 cm', () => {
    expect([openedTo(0.5), openedTo(24)]).toEqual([40, 800]);
  });

  it('lands on every half centimetre within 3 pixels of it on the screen, and nowhere else', () => {
    // 2.9 pixels off 4.5 cm, then 3.1.
    expect(openedTo(4.5 + 2.9 / 40)).toBe(180);
    expect(openedTo(4.5 - 2.9 / 40)).toBe(180);
    expect(openedTo(4.5 + 3.1 / 40)).toBeCloseTo(183.1);
    // Zoomed to 200 %, 3 pixels are 1.5 of the board's units.
    expect(openedTo(4.5 + 1.4 / 40, 2)).toBe(180);
    expect(openedTo(4.5 + 1.6 / 40, 2)).toBeCloseTo(181.6);
  });

  it('waits while the finger is within 16 pixels of its point', () => {
    const { gesture } = opening();

    expect(moveCompass(gesture, [10, -12])).toBeUndefined();
    expect(moveCompass(gesture, [10, -13])).toBeDefined();
  });
});

describe('openingText', () => {
  it('reads the opening to the millimetre, as the language writes it', () => {
    expect([200, 212, 211.8, 180].map((opening) => openingText(opening, 'fr').replace(/\s/gu, ' '))).toEqual([
      '5 cm',
      '5,3 cm',
      '5,3 cm',
      '4,5 cm',
    ]);
    expect(openingText(212, 'de').replace(/\s/gu, ' ')).toBe('5,3 cm');
  });
});

describe('sweepPoints', () => {
  it('draws at the exact opening, whatever the finger’s distance, its points 4 pixels apart at most', () => {
    const sweep = [
      [20, 300],
      [45, 90],
      [80, 260],
      [120, 180],
    ].reduce(
      (each, [degrees = 0, reach = 0]) => turnSweep(each, at(degrees, reach)),
      startSweep({ compass: COMPASS, point: at(0, 238), scale: 1 }),
    );

    const points = sweepPoints(sweep);

    expect(points.every((point) => Math.abs(distance(point, [0, 0]) - 200) < 0.01)).toBe(true);
    expect(points.slice(1).every((point, index) => distance(point, points[index] ?? point) <= 4)).toBe(true);
    expect(directionOf(points[0])).toBeCloseTo(0);
    expect(directionOf(points.at(-1))).toBeCloseTo(120);
    expect(sweep.compass.angle).toBeCloseTo(120);
    expect(sweep.compass.opening).toBe(200);
  });

  it('keeps its points as close on the screen zoomed in, and no farther on the board zoomed out', () => {
    [0.25, 4].forEach((scale) => {
      const start = startSweep({ compass: COMPASS, point: at(0, 300), scale });
      const points = sweepPoints(turnSweep(start, at(90, 300)));

      const farthest = Math.max(...points.slice(1).map((point, index) => distance(point, points[index] ?? point)));
      expect(farthest).toBeLessThanOrEqual(4 / Math.max(1, scale));
    });
  });

  it('goes either way round, across 180°', () => {
    expect(turnOf(sweepPoints(sweepThrough(250)))).toBeCloseTo(250);
    expect(turnOf(sweepPoints(sweepThrough(-250)))).toBeCloseTo(-250);
    expect(sweepThrough(250).compass.angle).toBeCloseTo(-110);
  });

  it('shortens as the finger goes back, and draws the other way past where it began', () => {
    expect(turnOf(sweepPoints(sweepThrough(200, 60)))).toBeCloseTo(60);
    expect(turnOf(sweepPoints(sweepThrough(60, -40)))).toBeCloseTo(-40);
  });

  it.each([350, 360, 500, -350, -720])('is a full circle, its last point on its first, turned by %d°', (degrees) => {
    const points = sweepPoints(sweepThrough(degrees));

    expect(turnOf(points)).toBeCloseTo(Math.sign(degrees) * 360);
    expect(points.at(-1)).toEqual(points[0]);
  });

  it('is not closed yet at 349°', () => {
    expect(turnOf(sweepPoints(sweepThrough(349)))).toBeCloseTo(349);
  });

  it('adds nothing past a full turn, and shortens at once as the finger turns back from there', () => {
    expect(sweepPoints(sweepThrough(500))).toEqual(sweepPoints(sweepThrough(360)));

    const back = sweepThrough(500, 480);

    // 20° back from the farthest: 340° left, up to the pencil.
    const points = sweepPoints(back);
    expect(turnOf(points)).toBeCloseTo(340);
    expect(directionOf(points.at(-1))).toBeCloseTo(120);
    expect(back.compass.angle).toBeCloseTo(120);
  });

  it('waits while the finger is within 16 pixels of the point, half as far on the board at 200 %', () => {
    const sweep = sweepThrough(40);

    expect(turnSweep(sweep, [-10, 12])).toBe(sweep);
    const zoomed = startSweep({ compass: COMPASS, point: at(0, 238), scale: 2 });
    expect(turnSweep(zoomed, at(90, 7.9))).toBe(zoomed);
    expect(turnSweep(zoomed, at(90, 8.1)).compass.angle).toBeCloseTo(90);
  });

  it('has no point before the finger turns it', () => {
    const start = startSweep({ compass: COMPASS, point: at(3, 230), scale: 1 });

    expect(sweepPoints(start)).toEqual([]);
    expect(sweepPoints(turnSweep(start, at(3, 230)))).toEqual([]);
    expect(sweepPoints(turnSweep(start, at(3, 250)))).toEqual([]);
  });
});
