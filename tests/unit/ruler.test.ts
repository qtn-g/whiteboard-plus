import { describe, expect, it } from 'vitest';

import { instrumentEdgeNear } from '../../src/ink/instruments';
import { moveRuler, placeRuler, rulerPartAt, startRulerGesture } from '../../src/ink/ruler';
import { ruledPoints } from '../../src/ink/set-square';

import type { InkPoint } from '../../src/types/ink.types';
import type { Instrument } from '../../src/types/instruments.types';
import type { Ruler } from '../../src/types/ruler.types';

/** A ruler level, its 0 at 0, 0: its body from -20 to 860 across, and from 0, its graduated edge, to 100 down. */
const LEVEL: Ruler = { angle: 0, origin: [0, 0] };

const ON_BOARD: readonly Instrument[] = [{ name: 'ruler', place: LEVEL }];

/** A finger at an angle from the 0, as far from it as the handle's middle. */
const HANDLE: InkPoint = [860, 50];

const turnedHandle = (degrees: number): InkPoint => {
  const radians = (degrees * Math.PI) / 180;
  const [x, y] = HANDLE;
  return [x * Math.cos(radians) - y * Math.sin(radians), x * Math.sin(radians) + y * Math.cos(radians)];
};

describe('placeRuler', () => {
  it('lies level, 22 cm by 2.5 cm at 40 pixels a cm, its middle where it is laid', () => {
    // From 60 to 940 across and from 350 to 450 down, the 0 half a centimetre from its left end.
    expect(placeRuler([500, 400])).toEqual({ angle: 0, origin: [80, 350] });
  });
});

describe('rulerPartAt', () => {
  it('finds the handle in the middle of its right end, a finger wide whatever the zoom', () => {
    expect(rulerPartAt({ point: [860, 50], ruler: LEVEL, scale: 1 })).toBe('handle');
    expect(rulerPartAt({ point: [885, 50], ruler: LEVEL, scale: 1 })).toBe('handle');
    expect(rulerPartAt({ point: [835, 50], ruler: LEVEL, scale: 2 })).toBe('body');
  });

  it('finds the body on the bar, and nothing beside it', () => {
    expect(rulerPartAt({ point: [-15, 95], ruler: LEVEL, scale: 1 })).toBe('body');
    expect(rulerPartAt({ point: [400, 5], ruler: LEVEL, scale: 1 })).toBe('body');
    expect(rulerPartAt({ point: [400, -5], ruler: LEVEL, scale: 1 })).toBeUndefined();
    expect(rulerPartAt({ point: [400, 105], ruler: LEVEL, scale: 1 })).toBeUndefined();
    expect(rulerPartAt({ point: [-25, 50], ruler: LEVEL, scale: 1 })).toBeUndefined();
  });

  it('follows the ruler as it turns about its 0', () => {
    const upright: Ruler = { angle: 90, origin: [0, 0] };

    expect(rulerPartAt({ point: [-50, 400], ruler: upright, scale: 1 })).toBe('body');
    expect(rulerPartAt({ point: [-50, 860], ruler: upright, scale: 1 })).toBe('handle');
  });
});

describe('instrumentEdgeNear, with a ruler', () => {
  it('rules along either long edge a stroke started within 24 pixels of it, its ink outside the ruler', () => {
    expect(instrumentEdgeNear(ON_BOARD, { point: [400, -20], scale: 1 })).toMatchObject({
      end: [860, 0],
      outward: [0, -1],
      start: [-20, 0],
    });
    expect(instrumentEdgeNear(ON_BOARD, { point: [400, 120], scale: 1 })).toMatchObject({
      end: [860, 100],
      outward: [0, 1],
      start: [-20, 100],
    });
    expect(instrumentEdgeNear(ON_BOARD, { point: [400, -25], scale: 1 })).toBeUndefined();
    expect(instrumentEdgeNear(ON_BOARD, { point: [400, 125], scale: 1 })).toBeUndefined();
  });

  it('reaches half as far in the board’s units at 200 %', () => {
    expect(instrumentEdgeNear(ON_BOARD, { point: [400, -11], scale: 2 })).toBeDefined();
    expect(instrumentEdgeNear(ON_BOARD, { point: [400, -13], scale: 2 })).toBeUndefined();
  });

  it('rules nothing beside a short end, even zoomed out, where a finger there reaches the long edges', () => {
    expect(instrumentEdgeNear(ON_BOARD, { point: [-25, 50], scale: 1 })).toBeUndefined();
    expect(instrumentEdgeNear(ON_BOARD, { point: [-25, 50], scale: 0.25 })).toBeUndefined();
  });

  it('rules against the edge, half the stroke’s width off it, never past its ends', () => {
    const edge = instrumentEdgeNear(ON_BOARD, { point: [400, -20], scale: 1 });
    if (!edge) {
      throw new Error('No edge.');
    }

    const points = ruledPoints(edge, { from: 0, size: 6, spacing: 4, to: 1 });

    expect(points.every(([, y]) => y === -3)).toBe(true);
    expect([points[0]?.[0], points.at(-1)?.[0]]).toEqual([-20, 860]);
  });
});

describe('moveRuler', () => {
  it('slides with the finger on its body', () => {
    const gesture = startRulerGesture({ part: 'body', point: [400, 50], ruler: LEVEL });

    expect(moveRuler(gesture, [450, 20])).toEqual({ angle: 0, origin: [50, -30] });
  });

  it('turns about its 0 with the finger on its handle, landing on 45° from 43°, staying at 37°', () => {
    const gesture = startRulerGesture({ part: 'handle', point: HANDLE, ruler: LEVEL });

    expect(moveRuler(gesture, turnedHandle(43))).toEqual({ angle: 45, origin: [0, 0] });
    expect(moveRuler(gesture, turnedHandle(37)).angle).toBeCloseTo(37);
    expect(moveRuler(gesture, turnedHandle(-88)).angle).toBe(-90);
  });
});
