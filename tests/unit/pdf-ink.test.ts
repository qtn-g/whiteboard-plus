import { describe, expect, it } from 'vitest';

import { INK_COLORS } from '../../src/ink/ink.constants';
import { applyMatrix, cubicOutlinePath, shownToPage, strokePaint, visibleBox } from '../../src/services/pdf/pdf-ink';

import type { InkPoint, Stroke } from '../../src/types/ink.types';
import type { PdfBox } from '../../src/types/pdf-ink.types';

/** A page of 600 × 800 points whose visible part does not start at its corner. */
const SHIFTED: PdfBox = { xMax: 610, xMin: 10, yMax: 820, yMin: 20 };

const stroke = (tool: Stroke['tool']): Stroke => ({
  color: INK_COLORS.red,
  points: [
    [10, 10],
    [80, 40],
  ],
  size: 6,
  tool,
});

describe('shownToPage', () => {
  // The page's own coordinates start at its bottom left and go up; the ink's, as the page shows, at its top left and
  // go down, after the page is turned as its file says.
  it.each([
    [0, [0, 0], [10, 820]],
    [0, [100, 50], [110, 770]],
    [90, [0, 0], [10, 20]],
    [90, [100, 50], [60, 120]],
    [180, [0, 0], [610, 20]],
    [180, [100, 50], [510, 70]],
    [270, [0, 0], [610, 820]],
    [270, [100, 50], [560, 720]],
  ] as const)('turned %i°, puts the ink drawn at %j on the page at %j', (rotation, shown, own) => {
    expect(applyMatrix(shownToPage({ box: SHIFTED, rotation }), shown)).toEqual(own);
  });

  it('reads a rotation the file writes negative or past a full turn as the page shows it', () => {
    const point: InkPoint = [100, 50];
    expect(applyMatrix(shownToPage({ box: SHIFTED, rotation: -90 }), point)).toEqual([560, 720]);
    expect(applyMatrix(shownToPage({ box: SHIFTED, rotation: 450 }), point)).toEqual([60, 120]);
  });
});

describe('visibleBox', () => {
  it('shows the part of the page its crop box and its media box share, as the PDF reader does', () => {
    expect(visibleBox({ crop: SHIFTED, media: { xMax: 595, xMin: 0, yMax: 842, yMin: 0 } })).toEqual({
      xMax: 595,
      xMin: 10,
      yMax: 820,
      yMin: 20,
    });
  });

  it('shows the whole media box when the crop box lies outside it', () => {
    const media: PdfBox = { xMax: 595, xMin: 0, yMax: 842, yMin: 0 };
    expect(visibleBox({ crop: { xMax: 1200, xMin: 1000, yMax: 100, yMin: 0 }, media })).toEqual(media);
  });
});

describe('cubicOutlinePath', () => {
  // The board's own path smooths the outline with quadratic curves, which PDF does not have: each is written as the
  // cubic curve it is.
  it('draws the outline as the board does, in cubic curves only', () => {
    expect(
      cubicOutlinePath([
        [0, 0],
        [3, 0],
        [3, 3],
        [0, 3],
      ]),
    ).toBe('M0.00,0.00 C2.00,0.00 3.00,0.50 3.00,1.50 C3.00,2.50 2.50,3.00 1.50,3.00 Z');
  });

  it('draws nothing for an outline too short to have a shape', () => {
    expect(
      cubicOutlinePath([
        [0, 0],
        [1, 1],
        [2, 2],
      ]),
    ).toBe('');
  });
});

describe('strokePaint', () => {
  it('paints a pen stroke opaque, in its colour, along its outline', () => {
    const paint = strokePaint(stroke('pen'));

    expect(paint.opacity).toBe(1);
    expect(paint.color.map((channel) => Math.round(channel * 255))).toEqual([0xdc, 0x26, 0x26]);
    expect(paint.path).toMatch(/^M[\d.,-]+( C[\d., -]+)+ Z$/u);
  });

  it('paints a highlighter stroke translucent, at the opacity it has on the board', () => {
    expect(strokePaint(stroke('highlighter')).opacity).toBe(0.4);
  });

  it.each([
    ['#dc2626', [0xdc, 0x26, 0x26]],
    ['#facc15', [0xfa, 0xcc, 0x15]],
  ])(
    'exports a highlighter stroke in its own colour at 40 %%, an old red one or a new yellow one: %s',
    (color, rgb) => {
      const paint = strokePaint({ ...stroke('highlighter'), color });

      expect(paint.color.map((channel) => Math.round(channel * 255))).toEqual(rgb);
      expect(paint.opacity).toBe(0.4);
    },
  );
});
