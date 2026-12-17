import { WHITEBOARD_GRID_MIN_SCALE, WHITEBOARD_GRID_SKIP } from './whiteboard.constants';

import type { BoardChoice } from '../../types/boards.types';
import type { Board, BoardId } from '../../types/storage.types';

/**
 * The board a whiteboard opens on: the one its pane showed last, else the one changed last that no other pane shows
 * or remembers. After a reload, the panes load at once: one must not take the board the other is about to show.
 * None: a new board.
 */
export const chooseBoard = ({ ids, remembered, reserved, taken }: BoardChoice): BoardId | undefined =>
  ids.find((id) => id === remembered && !taken.has(id)) ?? ids.find((id) => !reserved.has(id));

/**
 * Boards created in the same minute share their name: each of them gets a number, the first created 1. The others
 * have none.
 */
export const numberSameNames = ({
  boards,
  nameOf,
}: {
  readonly boards: readonly Board[];
  readonly nameOf: (board: Board) => string;
}): ReadonlyMap<BoardId, number> => {
  const sorted = [...boards].sort((first, second) => first.createdAt - second.createdAt);
  const names = sorted.map(nameOf);
  const countUpTo = (name: string, end: number): number => names.slice(0, end).filter((each) => each === name).length;
  return new Map(
    sorted.flatMap((board, index): [BoardId, number][] => {
      const name = names[index] ?? '';
      return countUpTo(name, names.length) > 1 ? [[board.id, countUpTo(name, index + 1)]] : [];
    }),
  );
};

/** A board not kept yet: it is kept once it holds ink, so "new board" tapped twice leaves no empty board behind. */
export const createBoard = (now: number): Board => ({
  createdAt: now,
  id: crypto.randomUUID(),
  strokes: [],
  updatedAt: now,
});

/**
 * How much the grid's spacing is scaled at a zoom: as much as the ink, so the grid moves with it; zoomed far out, by
 * a multiple of it, the dots too close together left out.
 */
export const gridScale = (zoom: number): number =>
  zoom >= WHITEBOARD_GRID_MIN_SCALE || zoom <= 0 ? zoom : gridScale(zoom * WHITEBOARD_GRID_SKIP);
