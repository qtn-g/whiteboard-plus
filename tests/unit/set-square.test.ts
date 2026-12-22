import { describe, expect, it } from 'vitest';

import {
  moveSetSquare,
  nearestEdge,
  placeSetSquare,
  ruledPoints,
  setSquareCorners,
  setSquareEdges,
  setSquarePartAt,
  snapAngle,
  startSetSquareGesture,
} from '../../src/ink/set-square';

import type { InkPoint } from '../../src/types/ink.types';
import type { SetSquare } from '../../src/types/set-square.types';

/** A set square level, the middle of its long edge at 0, 0: the edge runs from -280 to 280, its apex at 0, -280. */
const LEVEL: SetSquare = { angle: 0, origin: [0, 0] };

/** Three decimals, and never -0. */
const round = ([x, y]: InkPoint): InkPoint => [Math.round(x * 1000) / 1000 + 0, Math.round(y * 1000) / 1000 + 0];

describe('placeSetSquare', () => {
  it('lies level, its long edge 14 cm long at 40 pixels a cm, centred where it is laid', () => {
    const square = placeSetSquare([500, 400]);

    expect(square.angle).toBe(0);
    expect(setSquareCorners(square).map(round)).toEqual([
      [220, 540],
      [780, 540],
      [500, 260],
    ]);
  });
});

describe('setSquarePartAt', () => {
  it('finds the handle on the long edge’s right end, a finger wide whatever the zoom', () => {
    expect(setSquarePartAt({ point: [260, -10], scale: 1, square: LEVEL })).toBe('handle');
    expect(setSquarePartAt({ point: [300, 10], scale: 1, square: LEVEL })).toBe('handle');
    expect(setSquarePartAt({ point: [260, -10], scale: 2, square: LEVEL })).toBe('body');
  });

  it('finds the body inside the triangle, and nothing outside it', () => {
    expect(setSquarePartAt({ point: [0, -100], scale: 1, square: LEVEL })).toBe('body');
    expect(setSquarePartAt({ point: [-200, -200], scale: 1, square: LEVEL })).toBeUndefined();
    expect(setSquarePartAt({ point: [0, 30], scale: 1, square: LEVEL })).toBeUndefined();
  });

  it('follows the set square as it turns', () => {
    const turned: SetSquare = { angle: 90, origin: [0, 0] };

    expect(setSquarePartAt({ point: [100, 0], scale: 1, square: turned })).toBe('body');
    expect(setSquarePartAt({ point: [0, 280], scale: 1, square: turned })).toBe('handle');
  });
});

describe('nearestEdge, of a set square', () => {
  it('rules along the long edge a stroke started within 24 pixels of it', () => {
    const [long] = setSquareEdges(LEVEL);

    expect(nearestEdge(setSquareEdges(LEVEL), { point: [0, 20], scale: 1 })).toEqual(long);
    expect(nearestEdge(setSquareEdges(LEVEL), { point: [0, 30], scale: 1 })).toBeUndefined();
  });

  it('measures the reach on the screen: zoomed in, the reach is fewer of the ink’s units', () => {
    expect(nearestEdge(setSquareEdges(LEVEL), { point: [0, 20], scale: 2 })).toBeUndefined();
    expect(nearestEdge(setSquareEdges(LEVEL), { point: [0, 10], scale: 2 })).toBeDefined();
  });

  it('rules along a leg too, the nearest edge first', () => {
    const [, right, left] = setSquareEdges(LEVEL);

    expect(nearestEdge(setSquareEdges(LEVEL), { point: [150, -150], scale: 1 })).toEqual(right);
    expect(nearestEdge(setSquareEdges(LEVEL), { point: [-150, -150], scale: 1 })).toEqual(left);
  });

  it('points each edge’s outward side away from the triangle', () => {
    const [diagonal] = round([Math.SQRT1_2, 0]);

    expect(setSquareEdges(LEVEL).map((edge) => round(edge.outward))).toEqual([
      [0, 1],
      [diagonal, -diagonal],
      [-diagonal, -diagonal],
    ]);
  });
});

describe('ruledPoints', () => {
  it('lays the stroke straight along the edge, against it, within its ends', () => {
    const [long] = setSquareEdges(LEVEL);
    if (!long) {
      throw new Error('No long edge.');
    }

    const points = ruledPoints(long, { from: 0.5, size: 6, spacing: 4, to: 0.75 });

    expect(points.every(([, y]) => y === 3)).toBe(true);
    expect(round(points[0] ?? [0, 0])).toEqual([0, 3]);
    expect(round(points.at(-1) ?? [0, 0])).toEqual([140, 3]);
    expect(points).toHaveLength(36);
  });
});

describe('snapAngle', () => {
  it('lands on every multiple of 15° within 3°', () => {
    expect([13, 17.9, 44, 46, 88, 358, -16].map(snapAngle)).toEqual([15, 15, 45, 45, 90, 0, -15]);
  });

  it('leaves other angles as they are, from -180 to 180', () => {
    expect([11, 37.5, 52, 190].map(snapAngle)).toEqual([11, 37.5, 52, -170]);
  });
});

describe('moveSetSquare', () => {
  it('slides with the finger on its body', () => {
    const gesture = startSetSquareGesture({ part: 'body', point: [0, -100], square: LEVEL });

    expect(moveSetSquare(gesture, [50, -80])).toEqual({ angle: 0, origin: [50, 20] });
  });

  it('turns about its long edge’s middle with the finger on its handle, snapping to 15°', () => {
    const gesture = startSetSquareGesture({ part: 'handle', point: [280, 0], square: LEVEL });
    const at = (degrees: number): InkPoint => [
      280 * Math.cos((degrees * Math.PI) / 180),
      280 * Math.sin((degrees * Math.PI) / 180),
    ];

    expect(moveSetSquare(gesture, at(43)).angle).toBe(45);
    expect(moveSetSquare(gesture, at(37)).angle).toBeCloseTo(37);
    expect(moveSetSquare(gesture, at(-29)).angle).toBe(-30);
    expect(moveSetSquare(gesture, at(43)).origin).toEqual([0, 0]);
  });
});
