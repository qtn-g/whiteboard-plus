import type { InkPoint } from './ink.types';

/** The circle an arc is part of, in the ink's own units. */
export interface ArcCircle {
  readonly center: InkPoint;
  readonly radius: number;
}
