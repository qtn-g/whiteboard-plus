import type { DockOverlayRoom } from '../types/dock.types';

/** As close to where it should start as leaves it whole in the room. */
const wholeFrom = (left: number, { room, width }: DockOverlayRoom): number =>
  Math.max(room.left, Math.min(room.left + room.width - width, left));

/** Where what the bar opens starts, from the window's left edge: centred over its button, kept whole in the room. */
export const overlayLeft = (place: DockOverlayRoom): number =>
  wholeFrom(place.anchor.left + (place.anchor.width - place.width) / 2, place);

/** Where a strip of colours starts: at the bar's own left edge, its first colours close to the pen. */
export const colorStripLeft = (place: DockOverlayRoom): number => wholeFrom(place.anchor.left, place);
