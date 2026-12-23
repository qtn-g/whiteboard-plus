import { describe, expect, it } from 'vitest';

import { IDENTITY_VIEWPORT } from '../../src/ink/ink-geometry';
import { strokesAdded } from '../../src/ink/ink-render';

import type { InkPoint, InkScene, Stroke } from '../../src/types/ink.types';

const dot = (point: InkPoint): Stroke => ({ color: '#dc2626', points: [point], size: 6, tool: 'pen' });

const [first, second, third] = [dot([10, 10]), dot([20, 20]), dot([30, 30])];

const painted: InkScene = {
  background: undefined,
  pixelRatio: 1,
  strokes: [first, second],
  viewport: IDENTITY_VIEWPORT,
};

describe('strokesAdded', () => {
  it('finds the stroke just finished, over those already painted', () => {
    expect(strokesAdded(painted, { ...painted, strokes: [first, second, third] })).toEqual([third]);
  });

  it('asks for the whole scene when a painted stroke went, changed or moved in the order', () => {
    expect(strokesAdded(painted, { ...painted, strokes: [first] })).toBeUndefined();
    expect(strokesAdded(painted, { ...painted, strokes: [first, third, second] })).toBeUndefined();
    expect(strokesAdded(painted, { ...painted, strokes: [first, { ...second }, third] })).toBeUndefined();
  });

  it('asks for the whole scene when the view, the density or the background changed', () => {
    const strokes = [first, second, third];

    expect(
      strokesAdded(painted, { ...painted, strokes, viewport: { ...IDENTITY_VIEWPORT, scale: 2 } }),
    ).toBeUndefined();
    expect(strokesAdded(painted, { ...painted, pixelRatio: 2, strokes })).toBeUndefined();
    const background = { image: document.createElement('canvas'), size: { height: 10, width: 10 } };
    expect(strokesAdded(painted, { ...painted, background, strokes })).toBeUndefined();
  });
});
