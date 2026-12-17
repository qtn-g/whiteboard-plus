import { attempt } from './attempt';
import { WORKSHEET_MAX_BYTES } from './storage.constants';

import type { WorksheetRepository } from '../../types/storage.types';
import type { WbDatabase } from './database';

/**
 * The worksheets and their files, in two tables written together: the list and the ink are read and written often, the
 * file once.
 */
export const createWorksheetRepository = (database: WbDatabase): WorksheetRepository => ({
  add: async ({ file, worksheet }) => {
    if (file.bytes.byteLength > WORKSHEET_MAX_BYTES) {
      return { error: 'tooLarge', ok: false };
    }
    return attempt(() =>
      database.transaction('rw', database.worksheets, database.worksheetFiles, async () => {
        await database.worksheetFiles.put(file);
        await database.worksheets.put(worksheet);
      }),
    );
  },
  file: (id) => attempt(async () => (await database.worksheetFiles.get(id))?.bytes),
  get: (id) => attempt(() => database.worksheets.get(id)),
  list: () => attempt(() => database.worksheets.orderBy('updatedAt').reverse().toArray()),
  remove: (id) =>
    attempt(() =>
      database.transaction('rw', database.worksheets, database.worksheetFiles, async () => {
        await database.worksheets.delete(id);
        await database.worksheetFiles.delete(id);
      }),
    ),
  // Only a worksheet still kept: one removed meanwhile is not written back without its file.
  save: (worksheet) =>
    attempt(() =>
      database.transaction('rw', database.worksheets, async () => {
        if (!(await database.worksheets.get(worksheet.id))) {
          return;
        }
        await database.worksheets.put(worksheet);
      }),
    ),
});
