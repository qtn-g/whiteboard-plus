import type { DockOverlayRoom } from '../types/dock.types';

/** Where what the bar opens starts, from the window's left edge: centred over its button, kept whole in the room. */
export const overlayLeft = ({ anchor, room, width }: DockOverlayRoom): number => {
  const centred = anchor.left + (anchor.width - width) / 2;
  const last = room.left + room.width - width;
  return Math.max(room.left, Math.min(last, centred));
};
