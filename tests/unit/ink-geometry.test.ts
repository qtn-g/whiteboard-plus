import { describe, expect, it } from 'vitest';

import {
  fitContain,
  IDENTITY_VIEWPORT,
  outlinePath,
  rescaleFactor,
  scaleStroke,
  strokeHits,
  strokeOutline,
  toInk,
} from '../../src/ink/ink-geometry';

import type { Stroke } from '../../src/types/ink.types';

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
    expect(strokeHits(line, { point: [50, 12], radius: 8 })).toBe(true);
    expect(strokeHits(line, { point: [50, 14], radius: 8 })).toBe(false);
  });

  it('measures to the segment, not only to its points', () => {
    expect(strokeHits(line, { point: [50, 0], radius: 1 })).toBe(true);
  });

  it('touches past a segment’s end only within reach of it', () => {
    expect(strokeHits(line, { point: [108, 0], radius: 4 })).toBe(true);
    expect(strokeHits(line, { point: [110, 0], radius: 4 })).toBe(false);
  });

  it('touches a dot, a stroke of one point', () => {
    const dot: Stroke = { ...line, points: [[10, 10]] };

    expect(strokeHits(dot, { point: [16, 10], radius: 2 })).toBe(true);
    expect(strokeHits(dot, { point: [20, 10], radius: 2 })).toBe(false);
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
