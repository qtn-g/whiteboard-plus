import { BOARD_CENTIMETRE } from '../shared.constants';

import type {
  InkBounds,
  InkColor,
  InkEraser,
  InkHighlight,
  InkKeptTool,
  InkPaper,
  InkSettings,
  InkSize,
  InkWidth,
  PaperTone,
  PaperToneStyle,
  StrokeShape,
  StrokeTool,
} from '../types/ink.types';

/** The pen's strong colours, that a class reads from the back of the room. */
export const INK_COLORS: Record<InkColor, string> = {
  black: '#1f2328',
  blue: '#1d4ed8',
  green: '#15803d',
  orange: '#ea580c',
  purple: '#7e22ce',
  red: '#dc2626',
};

export const INK_COLOR_ORDER: readonly InkColor[] = ['black', 'blue', 'red', 'green', 'orange', 'purple'];

/** The highlighter's colours: its strokes let the words read through them, at 40 %. */
export const INK_HIGHLIGHTS: Record<InkHighlight, string> = {
  blue: '#38bdf8',
  green: '#4ade80',
  pink: '#f472b6',
  yellow: '#facc15',
};

export const INK_HIGHLIGHT_ORDER: readonly InkHighlight[] = ['yellow', 'green', 'pink', 'blue'];

/** The tools kept for the next lesson: all but "Déplacer". */
export const INK_KEPT_TOOLS: readonly InkKeptTool[] = ['pen', 'highlighter', 'eraser', 'select'];

export const INK_WIDTH_ORDER: readonly InkWidth[] = ['thin', 'medium', 'thick'];

/** The eraser's ways, in its menu: "Par endroits", as a real board's sponge, first. */
export const INK_ERASER_ORDER: readonly InkEraser[] = ['part', 'stroke'];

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
 * Each tool's stroke shape. No pressure: the board reports a mouse. The pen thins with speed, as a felt pen does; the
 * highlighter keeps its width.
 */
export const STROKE_SHAPE: Record<StrokeTool, StrokeShape> = {
  highlighter: { simulatePressure: false, smoothing: 0.5, streamline: 0.6, thinning: 0 },
  pen: { simulatePressure: true, smoothing: 0.5, streamline: 0.5, thinning: 0.5 },
};

/**
 * The decimals a path is written with. Each of its curves bends from the last one's, mirrored: what rounding takes adds
 * up from one to the next, and two decimals bent a long circle by a quarter of a unit.
 */
export const PATH_DECIMALS = 6;

/** How far the eraser reaches, in CSS pixels: a finger's width. */
export const ERASER_RADIUS = 16;

/** Points closer than this to the last one, in CSS pixels, add nothing to a stroke. */
export const MIN_POINT_DISTANCE = 1;

/** The smallest number of points a loop needs to enclose anything. */
export const LOOP_MIN_POINTS = 3;

/** The box round nothing: any point added to it is its box. */
export const EMPTY_BOUNDS: InkBounds = { bottom: -Infinity, left: Infinity, right: -Infinity, top: Infinity };

export const INK_HISTORY_LIMIT = 100;

/**
 * How long the hand rests before the ink is saved: longer than between two letters, shorter than it takes to close the
 * page.
 */
export const INK_SAVE_REST_MS = 300;

/** How far the whiteboard zooms: out to a quarter, to see a whole lesson; in to four times, to write small. */
export const INK_ZOOM = { max: 4, min: 0.25 } as const;

/** How much of the page always stays in view, across and down, in CSS pixels: a pupil's push never loses it. */
export const INK_MIN_IN_VIEW = 96;

/** The zooms the dock's buttons go through, one tap each. */
export const INK_ZOOM_STEPS: readonly number[] = [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4];

/** How close a zoom may be to a step and still be it: a pinch rarely lands on 100 % exactly. */
export const INK_ZOOM_STEP_TOLERANCE = 0.02;

export const DEFAULT_INK_SETTINGS: InkSettings = {
  color: 'black',
  eraser: 'part',
  highlight: 'yellow',
  tool: 'pen',
  width: 'medium',
};

/** The icon names the ink's controls write. */
export const INK_ICON = {
  background: 'rows-3',
  clear: 'trash-2',
  compass: 'drafting-compass',
  // The selection's bar: a copy of what is selected, and taking it away.
  copy: 'copy-plus',
  eraser: 'eraser',
  freeze: 'snowflake',
  // The instruments' menu; each instrument has its own picture in it.
  geometry: 'pencil-ruler',
  highlighter: 'highlighter',
  move: 'hand',
  // The tab over the active tool: its choices open upwards.
  openPicker: 'chevron-up',
  pen: 'pen',
  redo: 'redo-2',
  remove: 'trash-2',
  ruler: 'ruler',
  save: 'download',
  select: 'lasso-select',
  setSquare: 'triangle-right',
  undo: 'undo-2',
  unfreeze: 'play',
  zoomIn: 'plus',
  zoomOut: 'minus',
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

/**
 * The whiteboard's picture, as "Enregistrer" saves it: the farthest ink plus a margin of one of the board's
 * centimetres, so no stroke touches its edge; 2 picture pixels for each board pixel, sharp enough to print whatever
 * screen the window is on.
 */
export const BOARD_PICTURE = { margin: BOARD_CENTIMETRE, pixelRatio: 2 } as const;

/** The board's paper under its ink, the theme's warm off-white: a picture of it is never transparent. */
export const BOARD_PAPER_COLOR = '#f6f4ef';

/** A page with nothing under the ink: the shared screen's, and the whiteboard's "Blanc". */
export const BLANK_PAPER: InkPaper = { kind: 'blank' };

/**
 * How each line of a page's pattern draws: light greys, and the light blue of squared paper, that the ink reads above.
 * One pixel of the screen thick at any zoom, the baseline of writing lines two and darker.
 */
export const PAPER_TONES: Readonly<Record<PaperTone, PaperToneStyle>> = {
  baseline: { color: '#85827a', thickness: 2 },
  line: { color: '#c2beb4', thickness: 1 },
  square: { color: '#c9d3dd', thickness: 1 },
  staff: { color: '#85827a', thickness: 1 },
};

/** The shade of the x-height band of writing lines. */
export const PAPER_BAND_COLOR = '#ebe8e0';

/** The dots' colour, and their radius in CSS pixels at any zoom. */
export const PAPER_DOT = { color: '#d1cdc3', radius: 1.4 } as const;

/** The dots no closer than half their spacing at 100 %: zoomed far out, every other dot shows, and so on. */
export const PAPER_DOT_MIN_SCALE = 0.5;

/** How much the dots' spacing grows each time dots are left out. */
export const PAPER_DOT_SKIP = 2;
