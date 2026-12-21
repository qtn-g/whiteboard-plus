import Dexie from 'dexie';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { BACKUP_NOTHING_SHOWN } from '../../src/services/backup/backup.constants';
import { prepareBackup, restoreBackup } from '../../src/services/backup/backup.service';
import { readBackupFile } from '../../src/services/backup/backup-file';
import { createBackupRepository } from '../../src/services/storage/backup.repository';
import { createBoardRepository } from '../../src/services/storage/board.repository';
import { WbDatabase } from '../../src/services/storage/database';
import { createWorksheetRepository } from '../../src/services/storage/worksheet.repository';

import type { Backup, BackupRepository } from '../../src/types/backup.types';
import type { Board, BoardRepository, Worksheet, WorksheetRepository } from '../../src/types/storage.types';

const databases: WbDatabase[] = [];

/** One computer: a database of its own, nothing one test writes reaching another. */
const createComputer = (): {
  readonly backups: BackupRepository;
  readonly boards: BoardRepository;
  readonly database: WbDatabase;
  readonly worksheets: WorksheetRepository;
} => {
  const database = new WbDatabase(`test-${crypto.randomUUID()}`);
  databases.push(database);
  return {
    backups: createBackupRepository(database),
    boards: createBoardRepository(database),
    database,
    worksheets: createWorksheetRepository(database),
  };
};

const boardAt = (id: string, updatedAt: number): Board => ({
  background: 'lines',
  createdAt: 1,
  id,
  strokes: [{ color: '#000', points: [[updatedAt, 2]], size: 4, tool: 'pen' }],
  updatedAt,
});

const worksheetAt = (id: string, updatedAt: number): Worksheet => ({
  createdAt: 1,
  id,
  name: `${id}.pdf`,
  pageCount: 2,
  pageShown: 2,
  pages: [[], [{ color: '#000', points: [[updatedAt, 2]], size: 2, tool: 'pen' }]],
  picture: 'data:image/jpeg;base64,AA',
  updatedAt,
});

const pdfOf = (id: string): ArrayBuffer => new TextEncoder().encode(`%PDF-1.7\n${id}`).buffer;

const backupOf = (boards: readonly Board[], worksheets: readonly Worksheet[]): Backup => ({
  boards,
  savedAt: 50,
  worksheets: worksheets.map((worksheet) => ({ file: { bytes: pdfOf(worksheet.id), id: worksheet.id }, worksheet })),
});

const BACKUP = backupOf([boardAt('b1', 5), boardAt('b2', 5)], [worksheetAt('w1', 5)]);

const textOf = (bytes: ArrayBuffer | undefined): string => new TextDecoder().decode(bytes);

afterEach(async () => {
  vi.restoreAllMocks();
  await Promise.all(databases.splice(0).map((database) => Dexie.delete(database.name)));
});

describe('backup storage', () => {
  it('counts the boards and worksheets kept', async () => {
    const computer = createComputer();
    await computer.boards.save(boardAt('b1', 1));
    await computer.worksheets.add({ file: { bytes: pdfOf('w1'), id: 'w1' }, worksheet: worksheetAt('w1', 1) });

    expect(await computer.backups.count()).toEqual({ ok: true, value: { boards: 1, worksheets: 1 } });
  });

  it('counts a worksheet whose PDF is missing no more than the file would hold it', async () => {
    const computer = createComputer();
    await computer.worksheets.add({ file: { bytes: pdfOf('w1'), id: 'w1' }, worksheet: worksheetAt('w1', 1) });
    await computer.worksheets.add({ file: { bytes: pdfOf('w2'), id: 'w2' }, worksheet: worksheetAt('w2', 1) });
    await computer.database.worksheetFiles.delete('w2');

    const prepared = await prepareBackup({ now: 77, repository: computer.backups });

    expect(await computer.backups.count()).toEqual({ ok: true, value: { boards: 0, worksheets: 1 } });
    expect(prepared.ok && prepared.value.counts).toEqual({ boards: 0, worksheets: 1 });
  });

  it('prepares a file of every board and worksheet kept, with its PDF', async () => {
    const computer = createComputer();
    await computer.boards.save(boardAt('b1', 1));
    await computer.worksheets.add({ file: { bytes: pdfOf('w1'), id: 'w1' }, worksheet: worksheetAt('w1', 1) });

    const prepared = await prepareBackup({ now: 77, repository: computer.backups });

    expect(prepared.ok && prepared.value.counts).toEqual({ boards: 1, worksheets: 1 });
    const read = prepared.ok ? await readBackupFile(prepared.value.blob) : undefined;
    expect(read?.ok && read.value.savedAt).toBe(77);
    expect(read?.ok && read.value.boards).toEqual([boardAt('b1', 1)]);
    expect(read?.ok && read.value.worksheets.map(({ file, worksheet }) => [worksheet, textOf(file.bytes)])).toEqual([
      [worksheetAt('w1', 1), '%PDF-1.7\nw1'],
    ]);
  });

  it('restores every board and worksheet onto a computer that keeps nothing, and the same file again changes nothing', async () => {
    const computer = createComputer();

    const first = await restoreBackup({ backup: BACKUP, repository: computer.backups, shown: BACKUP_NOTHING_SHOWN });

    expect(first).toEqual({ ok: true, value: { added: 3, open: 0, unchanged: 0, updated: 0 } });
    expect(await computer.boards.get('b1')).toEqual({ ok: true, value: boardAt('b1', 5) });
    expect(await computer.boards.get('b2')).toEqual({ ok: true, value: boardAt('b2', 5) });
    expect(await computer.worksheets.get('w1')).toEqual({ ok: true, value: worksheetAt('w1', 5) });
    const file = await computer.worksheets.file('w1');
    expect(file.ok && textOf(file.value)).toBe('%PDF-1.7\nw1');

    const second = await restoreBackup({ backup: BACKUP, repository: computer.backups, shown: BACKUP_NOTHING_SHOWN });

    expect(second).toEqual({ ok: true, value: { added: 0, open: 0, unchanged: 3, updated: 0 } });
    expect(await computer.backups.count()).toEqual({ ok: true, value: { boards: 2, worksheets: 1 } });
  });

  it('replaces what is older here, keeps what is newer, and leaves alone what another pane shows', async () => {
    const computer = createComputer();
    await computer.boards.save(boardAt('b1', 4));
    await computer.boards.save(boardAt('b2', 9));
    await computer.worksheets.add({ file: { bytes: pdfOf('w1'), id: 'w1' }, worksheet: worksheetAt('w1', 1) });

    const restored = await restoreBackup({
      backup: BACKUP,
      repository: computer.backups,
      shown: { boards: new Set(), worksheets: new Set(['w1']) },
    });

    expect(restored).toEqual({ ok: true, value: { added: 0, open: 1, unchanged: 1, updated: 1 } });
    expect(await computer.boards.get('b1')).toEqual({ ok: true, value: boardAt('b1', 5) });
    expect(await computer.boards.get('b2')).toEqual({ ok: true, value: boardAt('b2', 9) });
    expect(await computer.worksheets.get('w1')).toEqual({ ok: true, value: worksheetAt('w1', 1) });
  });

  it('adds nothing at all when a write fails, and says it failed', async () => {
    const computer = createComputer();
    vi.spyOn(computer.database.worksheets, 'bulkPut').mockRejectedValue(new DOMException('full', 'QuotaExceededError'));

    const restored = await restoreBackup({ backup: BACKUP, repository: computer.backups, shown: BACKUP_NOTHING_SHOWN });

    expect(restored).toEqual({ error: 'failed', ok: false });
    vi.restoreAllMocks();
    expect(await computer.boards.list()).toEqual({ ok: true, value: [] });
    expect(await computer.worksheets.list()).toEqual({ ok: true, value: [] });
    expect(await computer.database.worksheetFiles.count()).toBe(0);
  });

  it('says the browser keeps nothing when the database is gone', async () => {
    const computer = createComputer();
    computer.database.close();

    expect(await restoreBackup({ backup: BACKUP, repository: computer.backups, shown: BACKUP_NOTHING_SHOWN })).toEqual({
      error: 'unavailable',
      ok: false,
    });
    expect(await prepareBackup({ now: 1, repository: computer.backups })).toEqual({ error: 'unavailable', ok: false });
  });
});
