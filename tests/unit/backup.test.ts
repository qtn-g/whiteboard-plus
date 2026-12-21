import { afterEach, describe, expect, it } from 'vitest';

import { i18n } from '../../src/i18n/i18n';
import { DEFAULT_INK_SETTINGS } from '../../src/ink/ink.constants';
import { extendGesture, finishGesture, startGesture } from '../../src/ink/ink-gesture';
import { createHistory } from '../../src/ink/ink-history';
import { BACKUP_FILE_MARK, BACKUP_FORMAT_VERSION } from '../../src/services/backup/backup.constants';
import { backupFileName, createBackupFile, readBackupFile } from '../../src/services/backup/backup-file';
import { WORKSHEET_MAX_BYTES } from '../../src/services/storage/storage.constants';

import type { Backup, BackupWorksheet } from '../../src/types/backup.types';
import type { Board, Worksheet } from '../../src/types/storage.types';

const PDF_START = '%PDF-1.7\n';

/** A PDF's bytes: its mark, then every value a byte can take, so a text encoding on the way would show. */
const pdfBytes = (size = 600): ArrayBuffer => {
  const bytes = new Uint8Array(size);
  bytes.set(new TextEncoder().encode(PDF_START));
  bytes.forEach((_, index) => {
    bytes[index] = index < PDF_START.length ? (bytes[index] ?? 0) : index % 256;
  });
  return bytes.buffer;
};

const BOARD: Board = {
  background: 'squares',
  createdAt: 1_700_000_000_000,
  id: 'board-1',
  strokes: [
    {
      color: '#1d4ed8',
      points: [
        [10, 20],
        [30.5, 40.25],
      ],
      size: 6,
      tool: 'pen',
    },
    { color: '#dc2626', points: [[5, 5]], size: 24, tool: 'highlighter' },
  ],
  updatedAt: 1_700_000_100_000,
};

/** A board kept before boards had a background. */
const OLD_BOARD: Board = { createdAt: 1, id: 'board-2', strokes: [], updatedAt: 2 };

const WORKSHEET: Worksheet = {
  createdAt: 1_700_000_000_000,
  id: 'worksheet-1',
  name: 'Les fractions.pdf',
  pageCount: 3,
  pageShown: 2,
  pages: [[], [{ color: '#000', points: [[100, 200]], size: 2, tool: 'pen' }], []],
  picture: 'data:image/jpeg;base64,AAAA',
  updatedAt: 1_700_000_200_000,
};

const entryOf = (worksheet: Worksheet, bytes: ArrayBuffer = pdfBytes()): BackupWorksheet => ({
  file: { bytes, id: worksheet.id },
  worksheet,
});

const BACKUP: Backup = {
  boards: [BOARD, OLD_BOARD],
  savedAt: 1_766_000_000_000,
  worksheets: [entryOf(WORKSHEET), entryOf({ ...WORKSHEET, id: 'worksheet-2', name: 'Copie.pdf' }, pdfBytes(5000))],
};

const bytesOf = (buffer: ArrayBuffer): number[] => [...new Uint8Array(buffer)];

/** A file as the Finder gives it. */
const fileOf = (parts: readonly BlobPart[], name: string): File => new File([...parts], name);

/** The file's first bytes, as a backup of another format number writes them. */
const headerOf = (version: number, manifestLength: number): Blob => {
  const numbers = new DataView(new ArrayBuffer(8));
  numbers.setUint32(0, version, true);
  numbers.setUint32(4, manifestLength, true);
  return new Blob([new TextEncoder().encode(BACKUP_FILE_MARK), numbers.buffer]);
};

/** A backup as another program could write it: any records, after the mark of this format. */
const fileWithManifest = (manifest: unknown): File => {
  const bytes = new TextEncoder().encode(JSON.stringify(manifest));
  return fileOf([headerOf(BACKUP_FORMAT_VERSION, bytes.byteLength), bytes], 'crafted.wbplus');
};

const readBack = async (backup: Backup): ReturnType<typeof readBackupFile> =>
  readBackupFile(fileOf([createBackupFile(backup)], 'backup.wbplus'));

describe('backup file', () => {
  afterEach(async () => {
    await i18n.setLocale('fr');
  });

  it('reads back every board and worksheet as written, each PDF byte for byte, and nothing else', async () => {
    const read = await readBack(BACKUP);

    expect(read.ok).toBe(true);
    if (!read.ok) {
      return;
    }
    expect(Object.keys(read.value).sort()).toEqual(['boards', 'savedAt', 'worksheets']);
    expect(read.value.savedAt).toBe(BACKUP.savedAt);
    expect(read.value.boards).toEqual([BOARD, OLD_BOARD]);
    expect(read.value.worksheets.map(({ worksheet }) => worksheet)).toEqual(
      BACKUP.worksheets.map(({ worksheet }) => worksheet),
    );
    expect(read.value.worksheets.map(({ file }) => [file.id, bytesOf(file.bytes)])).toEqual(
      BACKUP.worksheets.map(({ file }) => [file.id, bytesOf(file.bytes)]),
    );
  });

  it('restores the pieces a rub left as strokes of the shape kept before, two for a stroke cut in two', async () => {
    const [stroke] = BOARD.strokes;
    const strokes = stroke ? [{ ...stroke, points: [[0, 100] as const, [400, 100] as const] }] : [];
    const settings = { ...DEFAULT_INK_SETTINGS, eraser: 'part', tool: 'eraser' } as const;
    const start = startGesture({ point: [200, 0], scale: 1, settings, strokes });
    const rub = extendGesture(start, { points: [[200, 200]], strokes });
    const pieces = finishGesture(rub, createHistory(strokes)).strokes;
    const board: Board = { ...BOARD, strokes: pieces };

    const read = await readBack({ ...BACKUP, boards: [board] });

    expect(pieces).toHaveLength(2);
    expect(read.ok && read.value.boards[0]?.strokes).toEqual(pieces);
    expect(pieces.map((piece) => Object.keys(piece).sort())).toEqual([
      ['color', 'points', 'size', 'tool'],
      ['color', 'points', 'size', 'tool'],
    ]);
  });

  it('starts with its mark, and holds the PDFs as they are, not inflated by a text encoding', async () => {
    const blob = createBackupFile(BACKUP);
    const start = new TextDecoder().decode((await blob.arrayBuffer()).slice(0, BACKUP_FILE_MARK.length));

    expect(start).toBe(BACKUP_FILE_MARK);
    expect(blob.size).toBeLessThan(600 + 5000 + 2000);
  });

  it('reads back a backup with nothing in it', async () => {
    expect(await readBack({ boards: [], savedAt: 5, worksheets: [] })).toEqual({
      ok: true,
      value: { boards: [], savedAt: 5, worksheets: [] },
    });
  });

  it('is named by the language shown, with the stamp of the PNGs, and read in any language', async () => {
    const savedAt = new Date(2026, 11, 17, 14, 30);
    expect(backupFileName(savedAt)).toBe('Whiteboard+ sauvegarde 2026-12-17 14.30.wbplus');

    await i18n.setLocale('de');
    expect(backupFileName(savedAt)).toBe('Whiteboard+ Sicherung 2026-12-17 14.30.wbplus');
    const blob = createBackupFile(BACKUP);
    await i18n.setLocale('fr');

    expect((await readBackupFile(fileOf([blob], backupFileName(savedAt)))).ok).toBe(true);
  });

  describe('refuses as not a backup', () => {
    const PNG_START = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

    it.each([
      ['a photo', fileOf([new Uint8Array([...PNG_START, ...new Array(64).fill(0)])], 'photo.png')],
      ['a PDF', fileOf([pdfBytes()], 'fiche.pdf')],
      ['a text file', fileOf(['Liste des élèves\n'], 'notes.txt')],
      ['an empty file', fileOf([], 'vide.wbplus')],
    ])('%s', async (_, file) => {
      expect(await readBackupFile(file)).toEqual({ error: 'notBackup', ok: false });
    });
  });

  describe('refuses as damaged', () => {
    const damagedBy = async (backup: Backup): Promise<void> => {
      expect(await readBack(backup)).toEqual({ error: 'damaged', ok: false });
    };

    it('a backup cut short', async () => {
      const blob = createBackupFile(BACKUP);

      for (const end of [
        blob.size - 1,
        blob.size - 3000,
        BACKUP_FILE_MARK.length + 6,
        BACKUP_FILE_MARK.length + 20,
        BACKUP_FILE_MARK.length - 1,
        1,
      ]) {
        expect(await readBackupFile(fileOf([blob.slice(0, end)], 'cut.wbplus'))).toEqual({
          error: 'damaged',
          ok: false,
        });
      }
    });

    it('a backup with bytes added at its end', async () => {
      const file = fileOf([createBackupFile(BACKUP), 'more'], 'longer.wbplus');

      expect(await readBackupFile(file)).toEqual({ error: 'damaged', ok: false });
    });

    it('a backup whose records do not read as JSON', async () => {
      const manifest = new TextEncoder().encode('{"savedAt": 1, "boards": [');
      const file = fileOf([headerOf(BACKUP_FORMAT_VERSION, manifest.byteLength), manifest], 'broken.wbplus');

      expect(await readBackupFile(file)).toEqual({ error: 'damaged', ok: false });
    });

    it('a stroke without points', async () => {
      await damagedBy({
        ...BACKUP,
        boards: [{ ...BOARD, strokes: [{ color: '#000', points: [], size: 2, tool: 'pen' }] }],
      });
    });

    it('a board without its dates, or of a background the app does not have', async () => {
      const { updatedAt: _updatedAt, ...undated } = BOARD;

      for (const board of [undated, { ...BOARD, background: 'stars' }]) {
        expect(await readBackupFile(fileWithManifest({ boards: [board], savedAt: 1, worksheets: [] }))).toEqual({
          error: 'damaged',
          ok: false,
        });
      }
    });

    it('a worksheet whose pages do not match its page count', async () => {
      await damagedBy({ ...BACKUP, worksheets: [entryOf({ ...WORKSHEET, pageCount: 4 })] });
    });

    it('a worksheet shown on a page it does not have', async () => {
      await damagedBy({ ...BACKUP, worksheets: [entryOf({ ...WORKSHEET, pageShown: 4 })] });
    });

    it('two boards of one id', async () => {
      await damagedBy({ ...BACKUP, boards: [BOARD, BOARD] });
    });

    it('a PDF without its mark', async () => {
      await damagedBy({ ...BACKUP, worksheets: [entryOf(WORKSHEET, new TextEncoder().encode('not a pdf').buffer)] });
    });

    it('a PDF over the size a worksheet may have', async () => {
      await damagedBy({ ...BACKUP, worksheets: [entryOf(WORKSHEET, pdfBytes(WORKSHEET_MAX_BYTES + 1))] });
    });
  });

  it('takes a PDF of exactly the size a worksheet may have', async () => {
    expect((await readBack({ ...BACKUP, worksheets: [entryOf(WORKSHEET, pdfBytes(WORKSHEET_MAX_BYTES))] })).ok).toBe(
      true,
    );
  });

  it('refuses as newer a backup of a format number above the app’s', async () => {
    const manifest = new TextEncoder().encode('{"anything": "a later version writes"}');
    const file = fileOf([headerOf(BACKUP_FORMAT_VERSION + 1, manifest.byteLength), manifest], 'later.wbplus');

    expect(await readBackupFile(file)).toEqual({ error: 'newer', ok: false });
  });
});
