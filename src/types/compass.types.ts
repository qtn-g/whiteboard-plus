import type { InkPoint } from './ink.types';

/**
 * The compass lying on the board, in the ink's own units: where its point is, how far it is open, from its point to its
 * pencil's tip, and which way the pencil is from the point, in degrees, clockwise on the screen from the right.
 */
export interface Compass {
  readonly origin: InkPoint;
  readonly opening: number;
  readonly angle: number;
}

/** The compass's three round grips: the one that slides it, the one that draws, the one that opens it. */
export type CompassGrip = 'move' | 'draw' | 'open';

/** Where a finger lands on the compass: one of its grips, or its arm, which slides it as its move grip does. */
export type CompassPart = CompassGrip | 'arm';

/** A finger on or near the compass: its place, and the zoom, as the grips and the arm are a finger wide. */
export interface CompassTouch {
  readonly compass: Compass;
  readonly point: InkPoint;
  /** The viewport's scale: what a finger takes is set in CSS pixels. */
  readonly scale: number;
}

/** A finger on the compass, from where it was: sliding it, opening it, or turning it to draw. */
export interface CompassGesture {
  readonly kind: 'slide' | 'open' | 'draw';
  readonly from: InkPoint;
  readonly start: Compass;
  readonly scale: number;
}

/**
 * The compass turning to draw, its angles in degrees, not brought back within a turn. The arc goes from `from`, by
 * `turned`, a full turn at most either way: what the finger turns past it, `from` follows, so that the arc always ends
 * at the pencil. `begin` is where the pencil began, and where a closed circle starts.
 */
export interface CompassSweep {
  /** The compass as the finger has turned it. */
  readonly compass: Compass;
  readonly begin: number;
  readonly from: number;
  readonly turned: number;
  /** The finger's direction from the point, the last time it meant one. */
  readonly bearing: number;
  readonly scale: number;
}
