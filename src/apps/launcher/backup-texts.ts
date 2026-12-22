import { i18n } from '../../i18n/i18n';
import { platformWords } from '../../i18n/platform-words';
import { backupMegabytes } from '../../services/backup/backup.rules';
import { formatBoardDate } from '../whiteboard/board-name';

import type {
  Backup,
  BackupRefusal,
  BackupSaveOutcome,
  PreparedBackup,
  RestoreCounts,
  WorkCounts,
} from '../../types/backup.types';
import type { TextKey } from '../../types/i18n.types';
import type { Notice, Question } from '../../types/notifier.types';
import type { Result } from '../../types/result.types';
import type { StorageError } from '../../types/storage.types';

/** What the teacher is told of a backup not restored. */
const REFUSED_TEXT: Readonly<Record<BackupRefusal, TextKey>> = {
  damaged: 'apps.launcher.backup.refused.damaged',
  failed: 'apps.launcher.backup.refused.failed',
  newer: 'apps.launcher.backup.refused.newer',
  notBackup: 'apps.launcher.backup.refused.notBackup',
  unavailable: 'apps.launcher.backup.refused.unavailable',
};

/** Where a saved backup is, by how it was saved. */
const SAVED_TEXT: Readonly<Record<Exclude<BackupSaveOutcome['kind'], 'cancelled'>, TextKey>> = {
  downloaded: 'apps.launcher.backup.downloadedText',
  saved: 'apps.launcher.backup.savedText',
};

/** The two counts, worded: "4 tableaux", "1 fiche". */
const workWords = ({ boards, worksheets }: WorkCounts): { readonly boards: string; readonly worksheets: string } => ({
  boards: i18n.t('apps.launcher.backup.boards', { count: boards }),
  worksheets: i18n.t('apps.launcher.backup.worksheets', { count: worksheets }),
});

const keepsNothing = ({ boards, worksheets }: WorkCounts): boolean => boards === 0 && worksheets === 0;

/** Whether there is anything to back up. */
export const hasWork = (counts: Result<WorkCounts, StorageError> | undefined): boolean =>
  counts?.ok === true && !keepsNothing(counts.value);

/** The backup's line in the menu: what this computer keeps, or that it keeps nothing at all. Nothing while it is read. */
export const keptLine = (counts: Result<WorkCounts, StorageError> | undefined): string => {
  if (!counts) {
    return '';
  }
  if (!counts.ok) {
    return i18n.t('storage.failedText', platformWords());
  }
  return keepsNothing(counts.value)
    ? i18n.t('apps.launcher.backup.none', platformWords())
    : i18n.t('apps.launcher.backup.kept', { ...platformWords(), ...workWords(counts.value) });
};

/** The dialog's line once the file is ready: what it holds, and its size. */
export const readyLine = ({ blob, counts }: PreparedBackup): string =>
  i18n.t('apps.launcher.backup.ready', { ...workWords(counts), size: backupMegabytes(blob.size) });

export const restoreQuestion = (backup: Backup): Question => ({
  cancelLabel: i18n.t('apps.launcher.backup.question.cancel'),
  confirmLabel: i18n.t('apps.launcher.backup.question.confirm'),
  heading: i18n.t('apps.launcher.backup.question.heading'),
  text: i18n.t('apps.launcher.backup.question.text', {
    ...platformWords(),
    ...workWords({ boards: backup.boards.length, worksheets: backup.worksheets.length }),
    date: formatBoardDate(backup.savedAt),
  }),
  tone: 'accent',
});

export const restoredNotice = (counts: RestoreCounts): Notice => {
  const text = i18n.t('apps.launcher.backup.restoredText', counts);
  return {
    heading: i18n.t('apps.launcher.backup.restoredHeading'),
    text: counts.open > 0 ? `${text} ${i18n.t('apps.launcher.backup.restoredOpen', { count: counts.open })}` : text,
    tone: 'ok',
  };
};

export const refusedNotice = (refusal: BackupRefusal): Notice => ({
  heading: i18n.t('apps.launcher.backup.refused.heading'),
  text: i18n.t(REFUSED_TEXT[refusal], platformWords()),
  tone: 'warn',
});

export const savedNotice = (outcome: Exclude<BackupSaveOutcome, { readonly kind: 'cancelled' }>): Notice => ({
  heading: i18n.t('apps.launcher.backup.savedHeading'),
  text: i18n.t(SAVED_TEXT[outcome.kind], { name: outcome.name }),
  tone: 'ok',
});
