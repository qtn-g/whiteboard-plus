import { Move, MoveHorizontal, Pencil } from 'lucide';

import type { IconNode } from 'lucide';
import type { CompassGrip } from '../types/compass.types';

// The pictures drawn on a canvas, where no jl-icon can be: from the same icons as the rest of the app.

/** The box lucide draws every icon in. */
export const CANVAS_ICON_BOX = 24;

/** An icon's lines, each a path of its own: for icons drawn with paths alone. */
const pathsOf = (icon: IconNode): readonly string[] => icon.map(([, { d }]) => String(d));

/** What each grip of the compass shows: four arrows, a pencil, and a double arrow along its arm. */
export const COMPASS_GRIP_ICON: Readonly<Record<CompassGrip, readonly string[]>> = {
  draw: pathsOf(Pencil),
  move: pathsOf(Move),
  open: pathsOf(MoveHorizontal),
};
