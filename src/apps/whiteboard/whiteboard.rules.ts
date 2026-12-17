import { DEFAULT_BOARD_BACKGROUND } from '../../shared.constants';

import type { BoardBackground } from '../../shared.constants';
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

/**
 * A board not kept yet, on the dots: it is kept once it holds ink or another background, so "new board" tapped twice
 * leaves no empty board behind.
 */
export const createBoard = (now: number): Board => ({
  background: DEFAULT_BOARD_BACKGROUND,
  createdAt: now,
  id: crypto.randomUUID(),
  strokes: [],
  updatedAt: now,
});

/** A board's background: the dots on a board kept before boards had one, as it always showed them. */
export const backgroundOf = (board: Board): BoardBackground => board.background ?? DEFAULT_BOARD_BACKGROUND;
