import { createBackupRepository } from '../storage/backup.repository';
import { database } from '../storage/database';
import { planRestore } from './backup.rules';
import { createBackupFile } from './backup-file';

import type { Backup, BackupRepository, PreparedBackup, RestoreCounts, ShownWork } from '../../types/backup.types';
import type { Result } from '../../types/result.types';
import type { StorageError } from '../../types/storage.types';

/** Reads every board and worksheet, and makes the file of them, ready to save within a tap. */
export const prepareBackup = async ({
  now,
  repository,
}: {
  readonly now: number;
  readonly repository: Pick<BackupRepository, 'readAll'>;
}): Promise<Result<PreparedBackup, StorageError>> => {
  const read = await repository.readAll();
  if (!read.ok) {
    return read;
  }
  const { boards, worksheets } = read.value;
  return {
    ok: true,
    value: {
      blob: createBackupFile({ boards, savedAt: now, worksheets }),
      counts: { boards: boards.length, worksheets: worksheets.length },
      savedAt: now,
    },
  };
};

/**
 * Writes a backup over what this computer keeps, by the newer version of each board and worksheet, leaving alone what
 * another pane shows; gives what the notice says.
 */
export const restoreBackup = async ({
  backup,
  repository,
  shown,
}: {
  readonly backup: Backup;
  readonly repository: Pick<BackupRepository, 'readDates' | 'restore'>;
  readonly shown: ShownWork;
}): Promise<Result<RestoreCounts, StorageError>> => {
  const kept = await repository.readDates();
  if (!kept.ok) {
    return kept;
  }
  const plan = planRestore({ backup, kept: kept.value, shown });
  const written = await repository.restore(plan);
  return written.ok ? { ok: true, value: plan.counts } : written;
};

export const backups: BackupRepository = createBackupRepository(database);
