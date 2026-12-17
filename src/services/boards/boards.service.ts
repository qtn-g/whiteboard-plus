import { settings } from '../settings/settings.service';
import { createBoardRepository } from '../storage/board.repository';
import { database } from '../storage/database';

import type { BoardStore, BoardStoreDependencies } from '../../types/boards.types';
import type { PaneId } from '../../types/layout.types';
import type { BoardId } from '../../types/storage.types';

export const createBoardStore = ({ repository, settings: kept }: BoardStoreDependencies): BoardStore => {
  const shown = new Map<PaneId, BoardId>();

  return {
    ...repository,
    claim: ({ boardId, paneId }) => {
      shown.set(paneId, boardId);
      kept.set('boardOfPane', { ...kept.get('boardOfPane'), [paneId]: boardId });
    },
    release: (paneId) => {
      shown.delete(paneId);
    },
    remembered: (paneId) => kept.get('boardOfPane')?.[paneId],
    takenFrom: (paneId) =>
      new Set([...shown].filter(([otherPaneId]) => otherPaneId !== paneId).map(([, boardId]) => boardId)),
  };
};

export const boards: BoardStore = createBoardStore({ repository: createBoardRepository(database), settings });
