import { BYTES_PER_MEGABYTE } from '../../apps/pdf/pdf.constants';

import type {
  Backup,
  DatedWork,
  KeptWork,
  PlannedBoard,
  PlannedWorksheet,
  RestoreAction,
  RestoreCounts,
  RestorePlan,
  ShownWork,
} from '../../types/backup.types';

/**
 * What a restore does with one board or worksheet, by its id: one another pane shows is left alone, as that pane would
 * write its own ink back over it; one not kept here is added; one kept here is replaced only by a later change, so an
 * older backup never undoes what was done since.
 */
const actionOf = ({
  kept,
  shown,
  work,
}: {
  readonly kept: ReadonlyMap<string, number>;
  readonly shown: ReadonlySet<string>;
  readonly work: DatedWork;
}): RestoreAction => {
  if (shown.has(work.id)) {
    return 'open';
  }
  const keptAt = kept.get(work.id);
  if (keptAt === undefined) {
    return 'add';
  }
  return work.updatedAt > keptAt ? 'replace' : 'keep';
};

const updatedAtById = (works: readonly DatedWork[]): ReadonlyMap<string, number> =>
  new Map(works.map(({ id, updatedAt }) => [id, updatedAt]));

const countActions = (actions: readonly RestoreAction[]): RestoreCounts => {
  const countOf = (counted: RestoreAction): number => actions.filter((action) => action === counted).length;
  return { added: countOf('add'), open: countOf('open'), unchanged: countOf('keep'), updated: countOf('replace') };
};

/** What restoring a backup does with each of its boards and worksheets, and what the notice then says. */
export const planRestore = ({
  backup,
  kept,
  shown,
}: {
  readonly backup: Backup;
  readonly kept: KeptWork;
  readonly shown: ShownWork;
}): RestorePlan => {
  const keptBoards = updatedAtById(kept.boards);
  const keptWorksheets = updatedAtById(kept.worksheets);
  const boards = backup.boards.map(
    (board): PlannedBoard => ({ action: actionOf({ kept: keptBoards, shown: shown.boards, work: board }), board }),
  );
  const worksheets = backup.worksheets.map(
    (entry): PlannedWorksheet => ({
      action: actionOf({ kept: keptWorksheets, shown: shown.worksheets, work: entry.worksheet }),
      entry,
    }),
  );
  return { boards, counts: countActions([...boards, ...worksheets].map(({ action }) => action)), worksheets };
};

/** A backup's size as the dialog says it: in whole megabytes, rounded up, at least 1. */
export const backupMegabytes = (bytes: number): number => Math.max(1, Math.ceil(bytes / BYTES_PER_MEGABYTE));
