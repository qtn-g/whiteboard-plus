import { settings } from '../settings/settings.service';
import { database } from '../storage/database';
import { createWorksheetRepository } from '../storage/worksheet.repository';

import type { PaneId } from '../../types/layout.types';
import type { WorksheetId } from '../../types/storage.types';
import type { WorksheetStore, WorksheetStoreDependencies } from '../../types/worksheets.types';

export const createWorksheetStore = ({ repository, settings: kept }: WorksheetStoreDependencies): WorksheetStore => {
  const shown = new Map<PaneId, WorksheetId>();

  return {
    ...repository,
    claim: ({ paneId, worksheetId }) => {
      shown.set(paneId, worksheetId);
      kept.set('worksheetOfPane', { ...kept.get('worksheetOfPane'), [paneId]: worksheetId });
    },
    release: (paneId) => {
      shown.delete(paneId);
      const { [paneId]: _released, ...others } = kept.get('worksheetOfPane') ?? {};
      kept.set('worksheetOfPane', others);
    },
    remembered: (paneId) => kept.get('worksheetOfPane')?.[paneId],
    takenFrom: (paneId) =>
      new Set([...shown].filter(([otherPaneId]) => otherPaneId !== paneId).map(([, worksheetId]) => worksheetId)),
  };
};

export const worksheets: WorksheetStore = createWorksheetStore({
  repository: createWorksheetRepository(database),
  settings,
});
