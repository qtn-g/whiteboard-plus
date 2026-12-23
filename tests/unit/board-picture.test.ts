import { afterEach, describe, expect, it, vi } from 'vitest';

import { boardPictureFrame } from '../../src/ink/board-picture';
import { BLANK_PAPER } from '../../src/ink/ink.constants';
import { renderBoardPicture } from '../../src/ink/ink-render';

import type { InkPoint, Stroke } from '../../src/types/ink.types';

const dot = (point: InkPoint, size = 6): Stroke => ({ color: '#dc2626', points: [point], size, tool: 'pen' });

describe('boardPictureFrame', () => {
  it('frames an empty board as the board list does, at 2 pixels for each board pixel', () => {
    expect(boardPictureFrame([])).toEqual({
      left: 0,
      pixels: { height: 1600, width: 2560 },
      scale: 2,
      size: { height: 800, width: 1280 },
      top: 0,
    });
  });

  it('keeps a little writing in a corner on a page of the board’s shape', () => {
    expect(boardPictureFrame([dot([100, 80])]).size).toEqual({ height: 800, width: 1280 });
  });

  it('reaches the farthest ink right and down, and 40 board pixels past it', () => {
    expect(boardPictureFrame([dot([1497, 300]), dot([200, 897])]).size).toEqual({ height: 940, width: 1540 });
  });

  it('starts 40 board pixels before ink written up and left of the first screen', () => {
    expect(boardPictureFrame([dot([-497, -297]), dot([1497, 897])])).toMatchObject({
      left: -540,
      size: { height: 1280, width: 2080 },
      top: -340,
    });
  });

  it('shows ink all far up and left close by, on a page of the board’s shape', () => {
    expect(boardPictureFrame([dot([-2997, -1997])])).toMatchObject({
      left: -3040,
      size: { height: 800, width: 1280 },
      top: -2040,
    });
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

describe('renderBoardPicture', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('paints a highlighter stroke in its own colour at 40 %, an old red one as a new yellow one', () => {
    const painted: { readonly color: string; readonly opacity: number }[] = [];
    // jsdom draws nothing: what each stroke is filled with is kept instead.
    const canvas = document.createElement('canvas');
    const context = {
      canvas,
      clearRect: () => undefined,
      fill: () => painted.push({ color: context.fillStyle, opacity: context.globalAlpha }),
      fillRect: () => undefined,
      fillStyle: '',
      globalAlpha: 1,
      setTransform: () => undefined,
    };
    vi.stubGlobal('Path2D', class {});
    Object.defineProperty(canvas, 'getContext', { value: () => context });
    vi.spyOn(document, 'createElement').mockReturnValue(canvas);
    const highlight = (color: string): Stroke => ({ ...dot([100, 80], 24), color, tool: 'highlighter' });

    renderBoardPicture({ paper: BLANK_PAPER, strokes: [highlight('#dc2626'), highlight('#facc15')] });

    expect(painted).toEqual([
      { color: '#dc2626', opacity: 0.4 },
      { color: '#facc15', opacity: 0.4 },
    ]);
  });
});
