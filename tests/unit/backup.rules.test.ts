import { describe, expect, it } from 'vitest';

import { BACKUP_NOTHING_SHOWN } from '../../src/services/backup/backup.constants';
import { backupMegabytes, planRestore } from '../../src/services/backup/backup.rules';

import type { Backup, KeptWork } from '../../src/types/backup.types';
import type { Board, Worksheet } from '../../src/types/storage.types';

const boardAt = (id: string, updatedAt: number): Board => ({ createdAt: 1, id, strokes: [], updatedAt });

const worksheetAt = (id: string, updatedAt: number): Worksheet => ({
  createdAt: 1,
  id,
  name: `${id}.pdf`,
  pageCount: 1,
  pageShown: 1,
  pages: [[]],
  picture: 'data:image/jpeg;base64,AA',
  updatedAt,
});

const backupOf = ({
  boards = [],
  worksheets = [],
}: {
  readonly boards?: readonly Board[];
  readonly worksheets?: readonly Worksheet[];
}): Backup => ({
  boards,
  savedAt: 100,
  worksheets: worksheets.map((worksheet) => ({ file: { bytes: new ArrayBuffer(4), id: worksheet.id }, worksheet })),
});

const NOTHING_KEPT: KeptWork = { boards: [], worksheets: [] };

describe('planRestore', () => {
  it('adds what this computer does not keep', () => {
    const plan = planRestore({
      backup: backupOf({ boards: [boardAt('b', 5)], worksheets: [worksheetAt('w', 5)] }),
      kept: NOTHING_KEPT,
      shown: BACKUP_NOTHING_SHOWN,
    });

    expect(plan.boards.map(({ action, board }) => [board.id, action])).toEqual([['b', 'add']]);
    expect(plan.worksheets.map(({ action, entry }) => [entry.worksheet.id, action])).toEqual([['w', 'add']]);
    expect(plan.counts).toEqual({ added: 2, open: 0, unchanged: 0, updated: 0 });
  });

  it('restores a red highlighter stroke, drawn before the highlighter had its own colours, as it was', () => {
    const stroke = { color: '#dc2626', points: [[5, 5] as const], size: 24, tool: 'highlighter' } as const;

    const plan = planRestore({
      backup: backupOf({ boards: [{ ...boardAt('b', 5), strokes: [stroke] }] }),
      kept: NOTHING_KEPT,
      shown: BACKUP_NOTHING_SHOWN,
    });

    expect(plan.boards[0]?.board.strokes).toEqual([
      { color: '#dc2626', points: [[5, 5]], size: 24, tool: 'highlighter' },
    ]);
  });

  it('replaces what was changed here before the file’s, and keeps what was changed here at the same time or since', () => {
    const plan = planRestore({
      backup: backupOf({
        boards: [boardAt('older-here', 5), boardAt('same', 5), boardAt('newer-here', 5)],
        worksheets: [worksheetAt('older-here', 5), worksheetAt('newer-here', 5)],
      }),
      kept: {
        boards: [
          { id: 'older-here', updatedAt: 4 },
          { id: 'same', updatedAt: 5 },
          { id: 'newer-here', updatedAt: 6 },
        ],
        worksheets: [
          { id: 'older-here', updatedAt: 4 },
          { id: 'newer-here', updatedAt: 9 },
        ],
      },
      shown: BACKUP_NOTHING_SHOWN,
    });

    expect(plan.boards.map(({ action, board }) => [board.id, action])).toEqual([
      ['older-here', 'replace'],
      ['same', 'keep'],
      ['newer-here', 'keep'],
    ]);
    expect(plan.worksheets.map(({ action, entry }) => [entry.worksheet.id, action])).toEqual([
      ['older-here', 'replace'],
      ['newer-here', 'keep'],
    ]);
    expect(plan.counts).toEqual({ added: 0, open: 0, unchanged: 3, updated: 2 });
  });

  it('leaves alone what another pane shows, whatever its date, and counts it apart', () => {
    const plan = planRestore({
      backup: backupOf({
        boards: [boardAt('beside', 9), boardAt('beside-newer', 1)],
        worksheets: [worksheetAt('beside', 9)],
      }),
      kept: {
        boards: [
          { id: 'beside', updatedAt: 4 },
          { id: 'beside-newer', updatedAt: 4 },
        ],
        worksheets: [{ id: 'beside', updatedAt: 4 }],
      },
      shown: { boards: new Set(['beside', 'beside-newer']), worksheets: new Set(['beside']) },
    });

    expect(plan.boards.map(({ action }) => action)).toEqual(['open', 'open']);
    expect(plan.worksheets.map(({ action }) => action)).toEqual(['open']);
    expect(plan.counts).toEqual({ added: 0, open: 3, unchanged: 0, updated: 0 });
  });

  it('tells boards and worksheets apart: a board and a worksheet of one id are each their own', () => {
    const plan = planRestore({
      backup: backupOf({ boards: [boardAt('same-id', 5)], worksheets: [worksheetAt('same-id', 5)] }),
      kept: { boards: [{ id: 'same-id', updatedAt: 9 }], worksheets: [] },
      shown: { boards: new Set(), worksheets: new Set(['other']) },
    });

    expect(plan.boards.map(({ action }) => action)).toEqual(['keep']);
    expect(plan.worksheets.map(({ action }) => action)).toEqual(['add']);
  });
});

describe('backupMegabytes', () => {
  it('gives whole megabytes, rounded up, at least 1', () => {
    expect([0, 1, 1024 * 1024, 1024 * 1024 + 1, 23 * 1024 * 1024 - 5].map(backupMegabytes)).toEqual([1, 1, 1, 2, 23]);
  });
});
