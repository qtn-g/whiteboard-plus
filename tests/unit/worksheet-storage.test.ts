import Dexie from 'dexie';
import { afterEach, describe, expect, it } from 'vitest';

import { createWorksheet } from '../../src/apps/pdf/pdf.rules';
import { WbDatabase } from '../../src/services/storage/database';
import { DATABASE_SCHEMA_V1, WORKSHEET_MAX_BYTES } from '../../src/services/storage/storage.constants';
import { createWorksheetRepository } from '../../src/services/storage/worksheet.repository';
import { createWorksheetStore } from '../../src/services/worksheets/worksheets.service';

import type { Board, Settings, SettingsService, Worksheet } from '../../src/types/storage.types';

const databaseNames: string[] = [];

/** A database name of its own for each test: nothing one test writes reaches another. */
const newDatabaseName = (): string => {
  const name = `test-${crypto.randomUUID()}`;
  databaseNames.push(name);
  return name;
};

const openDatabase = (): WbDatabase => new WbDatabase(newDatabaseName());

const worksheetAt = (id: string, updatedAt: number): Worksheet => ({
  ...createWorksheet({ id, name: `${id}.pdf`, now: 1, pageCount: 2, picture: 'data:image/jpeg;base64,AA' }),
  updatedAt,
});

const fileOf = (id: string, size = 8): { readonly id: string; readonly bytes: ArrayBuffer } => ({
  bytes: new Uint8Array(size).fill(7).buffer,
  id,
});

const BOARD: Board = {
  createdAt: 1,
  id: 'board',
  strokes: [{ color: '#000', points: [[1, 2]], size: 4, tool: 'pen' }],
  updatedAt: 2,
};

afterEach(async () => {
  await Promise.all(databaseNames.splice(0).map((name) => Dexie.delete(name)));
});

describe('worksheet repository', () => {
  it('keeps a worksheet with its file, and reads both back', async () => {
    const repository = createWorksheetRepository(openDatabase());
    const worksheet = worksheetAt('fiche', 1);

    expect(await repository.add({ file: fileOf('fiche'), worksheet })).toEqual({ ok: true, value: undefined });

    expect(await repository.get('fiche')).toEqual({ ok: true, value: worksheet });
    const file = await repository.file('fiche');
    expect(file.ok && file.value && [...new Uint8Array(file.value)]).toEqual([7, 7, 7, 7, 7, 7, 7, 7]);
  });

  it('lists the worksheets the newest first, without their files', async () => {
    const repository = createWorksheetRepository(openDatabase());
    await repository.add({ file: fileOf('old'), worksheet: worksheetAt('old', 1) });
    await repository.add({ file: fileOf('new'), worksheet: worksheetAt('new', 3) });
    await repository.add({ file: fileOf('middle'), worksheet: worksheetAt('middle', 2) });

    const listed = await repository.list();

    expect(listed.ok && listed.value.map((worksheet) => worksheet.id)).toEqual(['new', 'middle', 'old']);
    expect(listed.ok && listed.value.every((worksheet) => !('bytes' in worksheet))).toBe(true);
  });

  it('writes a page’s ink again, its file untouched', async () => {
    const repository = createWorksheetRepository(openDatabase());
    await repository.add({ file: fileOf('fiche'), worksheet: worksheetAt('fiche', 1) });
    const inked: Worksheet = {
      ...worksheetAt('fiche', 5),
      pageShown: 2,
      pages: [[], [{ color: '#000', points: [[10, 20]], size: 2, tool: 'pen' }]],
    };

    await repository.save(inked);

    expect(await repository.get('fiche')).toEqual({ ok: true, value: inked });
    const file = await repository.file('fiche');
    expect(file.ok && file.value?.byteLength).toBe(8);
  });

  it('removes a worksheet with its file, and never writes a removed one back', async () => {
    const repository = createWorksheetRepository(openDatabase());
    await repository.add({ file: fileOf('fiche'), worksheet: worksheetAt('fiche', 1) });

    await repository.remove('fiche');
    await repository.save(worksheetAt('fiche', 2));

    expect(await repository.get('fiche')).toEqual({ ok: true, value: undefined });
    expect(await repository.file('fiche')).toEqual({ ok: true, value: undefined });
    expect(await repository.list()).toEqual({ ok: true, value: [] });
  });

  it('refuses a file over the size limit, and keeps nothing of it', async () => {
    const repository = createWorksheetRepository(openDatabase());

    const added = await repository.add({
      file: fileOf('big', WORKSHEET_MAX_BYTES + 1),
      worksheet: worksheetAt('big', 1),
    });

    expect(added).toEqual({ error: 'tooLarge', ok: false });
    expect(await repository.list()).toEqual({ ok: true, value: [] });
    expect(await repository.file('big')).toEqual({ ok: true, value: undefined });
  });

  it('takes a file of exactly the size limit', async () => {
    const repository = createWorksheetRepository(openDatabase());

    const added = await repository.add({
      file: fileOf('limit', WORKSHEET_MAX_BYTES),
      worksheet: worksheetAt('limit', 1),
    });

    expect(added.ok).toBe(true);
  });
});

describe('database upgrade', () => {
  it('opens a version 1 database with its boards and settings intact, and the worksheets added', async () => {
    const name = newDatabaseName();
    const before = new Dexie(name);
    before.version(1).stores(DATABASE_SCHEMA_V1);
    await before.table('boards').put(BOARD);
    await before.table('settings').put({ key: 'locale', value: 'de' });
    before.close();

    const after = new WbDatabase(name);

    expect(await after.boards.toArray()).toEqual([BOARD]);
    expect(await after.settings.get('locale')).toEqual({ key: 'locale', value: 'de' });
    expect(await after.worksheets.count()).toBe(0);
    expect(after.verno).toBe(2);
    after.close();
  });
});

describe('worksheet store', () => {
  const memorySettings = (): Pick<SettingsService, 'get' | 'set'> => {
    let kept: Partial<Settings> = {};
    return {
      get: (key) => kept[key],
      set: (key, value) => {
        kept = { ...kept, [key]: value };
      },
    };
  };

  it('remembers the worksheet each pane shows, keeps the others off it, and forgets it when the pane lets go', () => {
    const settings = memorySettings();
    const store = createWorksheetStore({ repository: createWorksheetRepository(openDatabase()), settings });

    store.claim({ paneId: 'left', worksheetId: 'fiche' });

    expect(store.remembered('left')).toBe('fiche');
    expect(store.takenFrom('right')).toEqual(new Set(['fiche']));
    expect(store.takenFrom('left')).toEqual(new Set());
    store.release('left');
    expect(store.remembered('left')).toBeUndefined();
    expect(store.takenFrom('right')).toEqual(new Set());
    expect(settings.get('worksheetOfPane')).toEqual({});
  });
});
