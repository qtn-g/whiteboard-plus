import type { InkPoint, InkViewport } from './ink.types';

/**
 * The set square lying on the board, in the ink's own units: where the middle of its long edge is (the protractor's
 * centre, the 0 of its centimetres), and how far it is turned, in degrees, clockwise on the screen. At 0° its long edge
 * is level, at the bottom, and its right angle points up.
 */
export interface SetSquare {
  readonly origin: InkPoint;
  readonly angle: number;
}

/** Where a finger lands on the set square: its rotate handle turns it, its body slides it. */
export type SetSquarePart = 'handle' | 'body';

/** One of the set square's three edges, from one corner to the next, with the way out of the triangle across it. */
export interface SetSquareEdge {
  readonly start: InkPoint;
  readonly end: InkPoint;
  /** A unit vector, square to the edge, pointing away from the set square. */
  readonly outward: InkPoint;
}

/** A finger moving the set square: sliding it from where it was, or turning it about its origin. */
export type SetSquareGesture =
  | { readonly kind: 'slide'; readonly from: InkPoint; readonly start: SetSquare }
  | { readonly kind: 'turn'; readonly from: InkPoint; readonly start: SetSquare };

/** A finger on or near the set square: its place, and the zoom, as the handle and the edges' reach are a finger. */
export interface SetSquareTouch {
  readonly square: SetSquare;
  readonly point: InkPoint;
  /** The viewport's scale: the handle and the edges' reach are set in CSS pixels. */
  readonly scale: number;
}

/** What draws the set square: where it lies, the view, and the angle to show while it turns. */
export interface SetSquareScene {
  readonly square: SetSquare;
  readonly pixelRatio: number;
  readonly viewport: InkViewport;
  readonly isTurning: boolean;
}
