import { describe, expect, it } from 'vitest';

import { boardPictureFrame } from '../../src/ink/board-picture';

import type { InkPoint, Stroke } from '../../src/types/ink.types';

const dot = (point: InkPoint, size = 6): Stroke => ({ color: '#dc2626', points: [point], size, tool: 'pen' });

describe('boardPictureFrame', () => {
  it('frames an empty board as the board list does, at 2 pixels for each board pixel', () => {
    expect(boardPictureFrame([])).toEqual({
      pixels: { height: 1600, width: 2560 },
      scale: 2,
      size: { height: 800, width: 1280 },
    });
  });

  it('keeps a little writing in a corner on a page of the board’s shape', () => {
    expect(boardPictureFrame([dot([100, 80])]).size).toEqual({ height: 800, width: 1280 });
  });

  it('reaches the farthest ink right and down, and 40 board pixels past it', () => {
    expect(boardPictureFrame([dot([1497, 300]), dot([200, 897])]).size).toEqual({ height: 940, width: 1540 });
  });

  it('counts a thick stroke’s half-width in how far the ink reaches', () => {
    expect(boardPictureFrame([dot([1490, 890], 20)]).size).toEqual({ height: 940, width: 1540 });
  });

  it('makes a very large board smaller, in the same proportions, to at most 16 000 000 pixels', () => {
    const { pixels, scale, size } = boardPictureFrame([dot([2997, 1997])]);

    expect(size).toEqual({ height: 2040, width: 3040 });
    expect(scale).toBeLessThan(2);
    expect(pixels.width * pixels.height).toBeLessThanOrEqual(16_000_000);
    expect(pixels.width * pixels.height).toBeGreaterThan(15_900_000);
    expect(pixels.width / pixels.height).toBeCloseTo(3040 / 2040, 2);
  });
});
