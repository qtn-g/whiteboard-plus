import { attempt } from './attempt';

import type { BoardRepository } from '../../types/storage.types';
import type { WbDatabase } from './database';

export const createBoardRepository = (database: WbDatabase): BoardRepository => ({
  get: (id) => attempt(() => database.boards.get(id)),
  ids: () => attempt(() => database.boards.orderBy('updatedAt').reverse().primaryKeys()),
  list: () => attempt(() => database.boards.orderBy('updatedAt').reverse().toArray()),
  remove: (id) => attempt(() => database.boards.delete(id)),
  save: (board) =>
    attempt(async () => {
      await database.boards.put(board);
    }),
});
