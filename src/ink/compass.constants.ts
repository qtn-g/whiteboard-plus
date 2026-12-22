import { BOARD_CENTIMETRE } from '../shared.constants';

import type { CompassGrip } from '../types/compass.types';

/**
 * How far the compass opens, in the ink's own units (CSS pixels at 100 %): 5 cm when it is laid, from 1 cm to 20 cm. It
 * lands on every half centimetre when it comes within `stepReach` CSS pixels of it, whatever the zoom.
 */
export const COMPASS_OPENING = {
  initial: 5 * BOARD_CENTIMETRE,
  max: 20 * BOARD_CENTIMETRE,
  min: BOARD_CENTIMETRE,
  step: BOARD_CENTIMETRE / 2,
  stepReach: 3,
} as const;

/**
 * What a finger takes of the compass, in CSS pixels whatever the zoom: its arm, 32 wide; its grips, each as far as
 * `gripReach` from its centre, on the arm's line: `move` behind the point, `draw` and `open` beyond the pencil's tip, far
 * enough to cover neither, nor each other. Within `pointReach` of the point, a finger's direction means nothing.
 */
export const COMPASS_TOUCH = {
  armReach: 16,
  gripOffset: { draw: 40, move: -40, open: 94 },
  gripReach: 26,
  pointReach: 16,
} as const;

/** The compass's grips, in the order a finger down is tried on them. */
export const COMPASS_GRIPS: readonly CompassGrip[] = ['draw', 'move', 'open'];

/** How the compass draws: how far apart an arc's points are, in CSS pixels, and what closes it. */
export const COMPASS_ARC = {
  /** From this many degrees on, the arc is a full circle. */
  closingTurn: 350,
  /** A turn shorter than this, in CSS pixels, is a finger's tremble on the grip: it draws nothing. */
  minLength: 1,
  /** The least points an arc has after its first, however short: enough to be told from a hand's line. */
  minSegments: 8,
  pointSpacing: 4,
} as const;

/** The compass's look, in CSS pixels at any zoom: a pale arm, a black cross for its point, a black dot for its tip. */
export const COMPASS_STYLE = {
  arm: '#f3f3f1',
  armEdge: '#8a8a88',
  armEdgeWidth: 1.5,
  armWidth: 12,
  gripFill: { draw: '#0a0a0a', move: '#ffffff', open: '#ffffff' },
  gripIcon: { draw: '#ffffff', move: '#0a0a0a', open: '#0a0a0a' },
  gripIconSize: 26,
  gripIconWidth: 2,
  gripRadius: 24,
  gripStroke: '#0a0a0a',
  gripStrokeWidth: 1.5,
  mark: '#0a0a0a',
  markHalo: '#ffffff',
  markHaloWidth: 2,
  pointReach: 10,
  pointWidth: 3,
  tipRadius: 6,
} as const;
