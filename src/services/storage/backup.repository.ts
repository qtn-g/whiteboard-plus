import { attempt } from './attempt';

import type {
  BackupRepository,
  BackupWorksheet,
  DatedWork,
  PlannedBoard,
  PlannedWorksheet,
  RestoreAction,
} from '../../types/backup.types';
import type { Worksheet, WorksheetFile } from '../../types/storage.types';
import type { WbDatabase } from './database';

/** The actions that write what the file holds. */
const WRITES: Readonly<Record<RestoreAction, boolean>> = { add: true, keep: false, open: false, replace: true };

const isWritten = ({ action }: PlannedBoard | PlannedWorksheet): boolean => WRITES[action];

const datesOf = (works: readonly DatedWork[]): readonly DatedWork[] =>
  works.map(({ id, updatedAt }) => ({ id, updatedAt }));

/** Each worksheet with its file: one whose file is missing cannot be shown, and is left out. */
const withFiles = (worksheets: readonly Worksheet[], files: readonly WorksheetFile[]): readonly BackupWorksheet[] => {
  const fileOf = new Map(files.map((file) => [file.id, file]));
  return worksheets.flatMap((worksheet) => {
    const file = fileOf.get(worksheet.id);
    return file ? [{ file, worksheet }] : [];
  });
};

/** The boards and the worksheets with their files, read and written together, for a backup and its restore. */
export const createBackupRepository = (database: WbDatabase): BackupRepository => ({
  // Counted as readAll reads them: a worksheet whose file is missing is not in the backup, so it is not counted.
  count: () =>
    attempt(() =>
      database.transaction('r', database.boards, database.worksheets, database.worksheetFiles, async () => {
        const [boards, worksheetIds, fileIds] = await Promise.all([
          database.boards.count(),
          database.worksheets.toCollection().primaryKeys(),
          database.worksheetFiles.toCollection().primaryKeys(),
        ]);
        const hasFile = new Set(fileIds);
        return { boards, worksheets: worksheetIds.filter((id) => hasFile.has(id)).length };
      }),
    ),
  readAll: () =>
    attempt(() =>
      database.transaction('r', database.boards, database.worksheets, database.worksheetFiles, async () => {
        const [boards, worksheets, files] = await Promise.all([
          database.boards.toArray(),
          database.worksheets.toArray(),
          database.worksheetFiles.toArray(),
        ]);
        return { boards, worksheets: withFiles(worksheets, files) };
      }),
    ),
  readDates: () =>
    attempt(async () => {
      const [boards, worksheets] = await Promise.all([database.boards.toArray(), database.worksheets.toArray()]);
      return { boards: datesOf(boards), worksheets: datesOf(worksheets) };
    }),
  // One transaction over the three tables: a write that fails leaves no board, worksheet or file of the backup.
  restore: (plan) =>
    attempt(() =>
      database.transaction('rw', database.boards, database.worksheets, database.worksheetFiles, async () => {
        const worksheets = plan.worksheets.filter(isWritten).map(({ entry }) => entry);
        await database.boards.bulkPut(plan.boards.filter(isWritten).map(({ board }) => board));
        await database.worksheetFiles.bulkPut(worksheets.map(({ file }) => file));
        await database.worksheets.bulkPut(worksheets.map(({ worksheet }) => worksheet));
      }),
    ),
});
