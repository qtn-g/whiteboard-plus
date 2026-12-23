import { describe, expect, it } from 'vitest';

import { INK_COLOR_ORDER, INK_COLORS, INK_HIGHLIGHT_ORDER, INK_HIGHLIGHTS } from '../../src/ink/ink.constants';
import { DOCK_HIGHLIGHT_TEXT, DOCK_PEN_TEXT } from '../../src/shell/dock-colors.constants';

/** WCAG 2.2's relative luminance of a colour written as #rrggbb. */
const luminance = (color: string): number => {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5]
    .map((start) => Number.parseInt(color.slice(start, start + 2), 16) / 255)
    .map((channel) => (channel <= 0.040_45 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};

/** WCAG 2.2's contrast ratio of two colours. */
const contrast = (one: string, other: string): number => {
  const [dark = 0, light = 0] = [luminance(one), luminance(other)].toSorted((a, b) => a - b);
  return (light + 0.05) / (dark + 0.05);
};

describe('the text on a button filled with its colour', () => {
  it('is measured as WCAG does: 21 for black on white, and 3.6 for white on the orange', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrast('#ffffff', INK_COLORS.orange)).toBeCloseTo(3.56, 1);
  });

  it.each([
    ...INK_COLOR_ORDER.map((color) => [`the pen's ${color}`, INK_COLORS[color], DOCK_PEN_TEXT[color]]),
    ...INK_HIGHLIGHT_ORDER.map((color) => [
      `the highlighter's ${color}`,
      INK_HIGHLIGHTS[color],
      DOCK_HIGHLIGHT_TEXT[color],
    ]),
  ])('reads on %s: at least 4.5:1', (_name, fill = '', text = '') => {
    expect(contrast(fill, text)).toBeGreaterThanOrEqual(4.5);
  });
});
