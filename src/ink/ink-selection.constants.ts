import { ERASER_RADIUS } from './ink.constants';

/**
 * The selection's measures, in CSS pixels at any zoom: the frame 8 pixels round the strokes; a finger 48 pixels wide
 * on its handle; the smallest frame, its longer side, that keeps the handle within reach; a copy landing 32 pixels
 * lower and to the right; a tap that stays within the eraser's reach; the bar's gap to the frame. A stroke is in a
 * loop when at least half of its length lies inside it: a word loosely looped is taken whole.
 */
export const INK_SELECTION = {
  barGap: 12,
  copyOffset: 32,
  frameMargin: 8,
  handleReach: 24,
  handleSize: 28,
  /** The bar's icons, as big as the dock's beside their names. */
  iconSize: 26,
  minFrameSide: 32,
  shareTaken: 0.5,
  tapReach: ERASER_RADIUS,
} as const;

/**
 * The loop and the frame: a dashed line, dark on a white edge, 2 CSS pixels at any zoom, so it reads on the board's
 * paper, a slide or the camera's picture. Dashes and gaps in CSS pixels.
 */
export const INK_SELECTION_LINE = {
  // The theme's text and white: the frame's own colours, drawn by CSS.
  color: '#0a0a0a',
  dash: [6, 4],
  edge: '#ffffff',
  edgeWidth: 4,
  width: 2,
} as const;
