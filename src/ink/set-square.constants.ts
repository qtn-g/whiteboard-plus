import { BOARD_CENTIMETRE } from '../shared.constants';

/**
 * The set square's measures, in the ink's own units (CSS pixels at 100 %): its long edge 14 cm, so its height and
 * half that edge 7 cm; ticks every 2 mm, the long ones and the figures every cm from 6 to 0 to 6; the protractor's
 * arc of radius 3.75 cm about the long edge's middle, a tick every 10°, a figure every 30°. Its centimetres are the
 * board's: one of them is a square of "Carreaux 1 cm".
 */
export const SET_SQUARE_SIZE = {
  angleFigureRadius: 3.1 * BOARD_CENTIMETRE,
  angleFigureStep: 30,
  angleLongTick: 18,
  angleTick: 9,
  angleTickStep: 10,
  arcRadius: 3.75 * BOARD_CENTIMETRE,
  centimetreReach: 6,
  figureFont: 13,
  figureInset: 28,
  halfLength: 7 * BOARD_CENTIMETRE,
  longTick: 18,
  pivotRadius: 5,
  tick: 9,
  ticksPerCentimetre: 5,
} as const;

/**
 * How the set square answers a finger, in CSS pixels whatever the zoom: its rotate handle is as big as a finger, and a
 * stroke started this near one of its edges is ruled along it. It snaps to every 15° within 3°.
 */
export const SET_SQUARE_TOUCH = {
  angleReach: 3,
  angleStep: 15,
  edgeReach: 24,
  handleRadius: 20,
  handleReach: 32,
} as const;

/** How far apart the points of a ruled stroke are, in CSS pixels: close enough for an even line. */
export const RULED_POINT_SPACING = 4;

/** A full turn, in degrees. */
export const FULL_TURN = 360;

export const HALF_TURN = 180;

/** The set square's look, from the design: a pale, see-through body, grey edges, dark ticks and figures. */
export const SET_SQUARE_STYLE = {
  angleTick: '#5c5c5a',
  arc: '#8a8a88',
  body: 'rgb(250 250 249 / 78%)',
  edge: '#8a8a88',
  edgeWidth: 1.5,
  figure: '#3a3a38',
  figureFont: '500 {size}px "Inter Variable", Inter, sans-serif',
  handleFill: '#ffffff',
  handleStroke: '#0a0a0a',
  handleWidth: 1.5,
  lineWidth: 1,
  pill: '#0a0a0a',
  pillFont: '600 {size}px "Inter Variable", Inter, sans-serif',
  pillFontSize: 18,
  pillHeight: 32,
  pillOffset: 56,
  pillPadding: 12,
  pillText: '#ffffff',
  tick: '#3a3a38',
  tickWidth: 1.2,
} as const;

/**
 * The turning arrow on the rotate handle: an arc from `start` to `end` (in half turns, clockwise from the right), as
 * big as `size` of the handle's radius, its head's two strokes `long` and `short` of the arc's radius.
 */
export const SET_SQUARE_HANDLE_ARROW = {
  end: 1.25,
  head: { long: 0.5, short: 0.1 },
  size: 0.45,
  start: -0.25,
  width: 1.8,
} as const;

/** The placeholder for a font's size in the styles above. */
export const FONT_SIZE_TOKEN = '{size}';
