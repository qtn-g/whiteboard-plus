import type { InkPoint } from './ink.types';

/**
 * The ruler lying on the board, in the ink's own units: where its 0 is, on its top edge, and how far it is turned about
 * it, in degrees, clockwise on the screen. At 0° it is level, its graduations along the top.
 */
export interface Ruler {
  readonly origin: InkPoint;
  readonly angle: number;
}

/** A finger on or near the ruler: its place, and the zoom, as the handle and the edges' reach are a finger. */
export interface RulerTouch {
  readonly ruler: Ruler;
  readonly point: InkPoint;
  /** The viewport's scale: the handle and the edges' reach are set in CSS pixels. */
  readonly scale: number;
}
