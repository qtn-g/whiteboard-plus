import type { BoardChoice } from '../../types/boards.types';
import type { Board } from '../../types/storage.types';

/**
 * The board a whiteboard opens on: the one its pane showed last, else the one changed last, but never one another
 * pane shows. None: a new board.
 */
export const chooseBoard = ({ boards, remembered, taken }: BoardChoice): Board | undefined => {
  const free = boards.filter((board) => !taken.has(board.id));
  return free.find((board) => board.id === remembered) ?? free[0];
};

/** A board not kept yet: it is kept once it holds ink, so "new board" tapped twice leaves no empty board behind. */
export const createBoard = (now: number): Board => ({
  createdAt: now,
  id: crypto.randomUUID(),
  strokes: [],
  updatedAt: now,
});
