import type { StrokeOptions } from 'perfect-freehand';
import type { InkColor, InkSettings, InkSize, InkTool, InkWidth, StrokeTool } from '../types/ink.types';

/** Strong colours a class reads from the back of the room, white for a dark slide. */
export const INK_COLORS: Record<InkColor, string> = {
  black: '#1f2328',
  blue: '#1d4ed8',
  green: '#15803d',
  orange: '#ea580c',
  purple: '#7e22ce',
  red: '#dc2626',
  white: '#ffffff',
  yellow: '#facc15',
};

export const INK_COLOR_ORDER: readonly InkColor[] = [
  'black',
  'blue',
  'red',
  'green',
  'orange',
  'purple',
  'yellow',
  'white',
];

export const INK_TOOL_ORDER: readonly InkTool[] = ['pen', 'highlighter', 'eraser'];

export const INK_WIDTH_ORDER: readonly InkWidth[] = ['thin', 'medium', 'thick'];

/** A pen's diameter, in CSS pixels. */
export const INK_WIDTHS: Record<InkWidth, number> = {
  medium: 6,
  thick: 12,
  thin: 3,
};

/** A highlighter is wider than a pen of the same width. */
export const TOOL_WIDTH_FACTOR: Record<StrokeTool, number> = {
  highlighter: 4,
  pen: 1,
};

export const STROKE_OPACITY: Record<StrokeTool, number> = {
  highlighter: 0.4,
  pen: 1,
};

/**
 * perfect-freehand's settings. No pressure: the board reports a mouse. The pen thins with speed, as a felt pen
 * does; the highlighter keeps its width.
 */
export const STROKE_OPTIONS: Record<StrokeTool, StrokeOptions> = {
  highlighter: { simulatePressure: false, smoothing: 0.5, streamline: 0.6, thinning: 0 },
  pen: { simulatePressure: true, smoothing: 0.5, streamline: 0.5, thinning: 0.5 },
};

/** How far the eraser reaches, in CSS pixels: a finger's width. */
export const ERASER_RADIUS = 16;

/** Points closer than this to the last one, in CSS pixels, add nothing to a stroke. */
export const MIN_POINT_DISTANCE = 1;

export const INK_HISTORY_LIMIT = 100;

export const DEFAULT_INK_SETTINGS: InkSettings = {
  color: 'black',
  tool: 'pen',
  width: 'medium',
};

/** The icon names the ink's controls write. */
export const INK_ICON = {
  clear: 'trash-2',
  eraser: 'eraser',
  freeze: 'snowflake',
  highlighter: 'highlighter',
  pen: 'pen',
  redo: 'redo-2',
  save: 'download',
  undo: 'undo-2',
  unfreeze: 'play',
} as const;

/**
 * How far two shapes may differ and still be one picture at two pixel densities: captures round their sizes, so a
 * 1441 × 901 window captured on a Retina screen is not exactly twice its size on the board.
 */
export const SAME_SHAPE_TOLERANCE = 0.01;

/** A board's picture in the board list, in canvas pixels: sharp on a Retina screen at the card's width. */
export const THUMBNAIL_SIZE: InkSize = { height: 200, width: 320 };

/** The smallest part of a board a picture shows: a few strokes in a corner stay a few strokes, not a close-up. */
export const THUMBNAIL_MIN_EXTENT: InkSize = { height: 800, width: 1280 };
