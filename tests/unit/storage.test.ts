import { afterEach, describe, expect, it, vi } from 'vitest';

import { DEFAULT_TIMER_STATE } from '../../src/apps/timer/timer.constants';
import { createSettingsService } from '../../src/services/settings/settings.service';
import { createBoardRepository } from '../../src/services/storage/board.repository';
import { WbDatabase } from '../../src/services/storage/database';
import { isInkSettings, isLayoutState, withKnownInkColor } from '../../src/services/storage/settings.guards';
import { createSettingsRepository } from '../../src/services/storage/settings.repository';

import type { LayoutState } from '../../src/types/layout.types';
import type { Board } from '../../src/types/storage.types';

const databases: WbDatabase[] = [];

/** A database of its own for each test: nothing one test writes reaches another. */
const openDatabase = (): WbDatabase => {
  const database = new WbDatabase(`test-${crypto.randomUUID()}`);
  databases.push(database);
  return database;
};

const boardAt = (id: string, updatedAt: number): Board => ({
  createdAt: 1,
  id,
  strokes: [{ color: '#000', points: [[1, 2]], size: 4, tool: 'pen' }],
  updatedAt,
});

const LAYOUT: LayoutState = {
  focusedPaneId: 'pane-1',
  mode: 'split',
  panes: [
    { appId: 'whiteboard', id: 'pane-1' },
    { appId: 'screen', id: 'pane-2' },
  ],
  ratio: 0.5,
};

describe('board repository', () => {
  afterEach(async () => {
    await Promise.all(databases.splice(0).map((database) => database.delete()));
  });

  it('keeps boards and lists them, the one changed last first', async () => {
    const repository = createBoardRepository(openDatabase());

    await repository.save(boardAt('old', 1));
    await repository.save(boardAt('new', 2));

    expect(await repository.list()).toEqual({ ok: true, value: [boardAt('new', 2), boardAt('old', 1)] });
  });

  it('reads back a red highlighter stroke, drawn before the highlighter had its own colours, as it was', async () => {
    const repository = createBoardRepository(openDatabase());
    const stroke = { color: '#dc2626', points: [[5, 5] as const], size: 24, tool: 'highlighter' } as const;

    await repository.save({ ...boardAt('old', 1), strokes: [stroke] });

    expect(await repository.list()).toMatchObject({
      ok: true,
      value: [{ strokes: [{ color: '#dc2626', points: [[5, 5]], size: 24, tool: 'highlighter' }] }],
    });
  });

  it('writes a board again under its id, and removes it', async () => {
    const repository = createBoardRepository(openDatabase());
    await repository.save(boardAt('board', 1));

    await repository.save(boardAt('board', 5));
    expect(await repository.list()).toEqual({ ok: true, value: [boardAt('board', 5)] });

    await repository.remove('board');
    expect(await repository.list()).toEqual({ ok: true, value: [] });
  });

  it('says the storage is unavailable rather than throwing, when the browser keeps nothing', async () => {
    const database = openDatabase();
    vi.spyOn(database.boards, 'orderBy').mockImplementation(() => {
      throw Object.assign(new Error('No IndexedDB'), { name: 'MissingAPIError' });
    });

    expect(await createBoardRepository(database).list()).toEqual({ error: 'unavailable', ok: false });
  });
});

describe('settings repository', () => {
  afterEach(async () => {
    await Promise.all(databases.splice(0).map((database) => database.delete()));
  });

  it('reads back what it wrote', async () => {
    const repository = createSettingsRepository(openDatabase());

    await repository.write({ key: 'locale', value: 'de' });
    await repository.write({ key: 'layout', value: LAYOUT });

    const read = await repository.readAll();
    expect(read.ok && read.value).toMatchObject({ layout: LAYOUT, locale: 'de' });
  });

  it('drops a setting an older version wrote in another shape', async () => {
    const database = openDatabase();
    await database.settings.put({ key: 'layout', value: { panes: 'left,right' } });
    await database.settings.put({ key: 'ink', value: { color: 'red', tool: 'laser', width: 'thin' } });

    const read = await createSettingsRepository(database).readAll();

    expect(read).toEqual({
      ok: true,
      value: {
        boardOfPane: undefined,
        camera: undefined,
        ink: undefined,
        layout: undefined,
        locale: undefined,
        timerOfPane: undefined,
        timerSound: undefined,
        worksheetOfPane: undefined,
      },
    });
  });

  it("drops a broken timer, so its pane opens idle on the countdown, and keeps the other panes' timers", async () => {
    const database = openDatabase();
    await database.settings.put({
      key: 'timerOfPane',
      value: {
        'pane-1': { countdown: { durationMs: -1, status: 'running' }, mode: 'countdown' },
        'pane-2': DEFAULT_TIMER_STATE,
      },
    });
    await database.settings.put({ key: 'timerSound', value: 'loud' });

    const read = await createSettingsRepository(database).readAll();

    expect(read.ok && [read.value.timerOfPane, read.value.timerSound]).toEqual([
      { 'pane-2': DEFAULT_TIMER_STATE },
      undefined,
    ]);
  });

  it('drops timers kept as anything but one per pane', async () => {
    const database = openDatabase();
    await database.settings.put({ key: 'timerOfPane', value: 'running' });

    const read = await createSettingsRepository(database).readAll();

    expect(read.ok && read.value.timerOfPane).toBeUndefined();
  });

  it('keeps the camera chosen last by the id the browser gives it, and drops anything else', async () => {
    const kept = openDatabase();
    await kept.settings.put({ key: 'camera', value: 'b7f3c1e0' });
    const broken = openDatabase();
    await broken.settings.put({ key: 'camera', value: { deviceId: 'b7f3c1e0' } });

    const [read, dropped] = await Promise.all([kept, broken].map((each) => createSettingsRepository(each).readAll()));

    expect(read?.ok && read.value.camera).toBe('b7f3c1e0');
    expect(dropped?.ok && dropped.value.camera).toBeUndefined();
  });

  it('keeps the tool and width chosen with a colour the dock no longer has', async () => {
    const database = openDatabase();
    await database.settings.put({ key: 'ink', value: { color: 'yellow', tool: 'highlighter', width: 'thick' } });

    const read = await createSettingsRepository(database).readAll();

    expect(read.ok && read.value.ink).toEqual({
      color: 'black',
      eraser: 'part',
      highlight: 'yellow',
      tool: 'highlighter',
      width: 'thick',
    });
  });

  it('gives ink settings kept with no eraser’s way, or one the app does not have, the eraser "Par endroits"', async () => {
    const older = openDatabase();
    await older.settings.put({ key: 'ink', value: { color: 'red', tool: 'eraser', width: 'thin' } });
    const unknown = openDatabase();
    await unknown.settings.put({ key: 'ink', value: { color: 'blue', eraser: 'sponge', tool: 'pen', width: 'thick' } });
    const chosen = openDatabase();
    await chosen.settings.put({ key: 'ink', value: { color: 'blue', eraser: 'stroke', tool: 'pen', width: 'thick' } });

    const reads = await Promise.all([older, unknown, chosen].map((each) => createSettingsRepository(each).readAll()));

    expect(reads.map((read) => read.ok && read.value.ink)).toEqual([
      { color: 'red', eraser: 'part', highlight: 'yellow', tool: 'eraser', width: 'thin' },
      { color: 'blue', eraser: 'part', highlight: 'yellow', tool: 'pen', width: 'thick' },
      { color: 'blue', eraser: 'stroke', highlight: 'yellow', tool: 'pen', width: 'thick' },
    ]);
  });

  it('starts the highlighter yellow for settings kept before it had colours, a red highlighter included', async () => {
    const older = openDatabase();
    const kept = { color: 'red', eraser: 'stroke', tool: 'highlighter', width: 'thick' };
    await older.settings.put({ key: 'ink', value: kept });
    const unknown = openDatabase();
    await unknown.settings.put({ key: 'ink', value: { ...kept, highlight: 'red' } });
    const chosen = openDatabase();
    await chosen.settings.put({ key: 'ink', value: { ...kept, highlight: 'pink' } });

    const reads = await Promise.all([older, unknown, chosen].map((each) => createSettingsRepository(each).readAll()));

    expect(reads.map((read) => read.ok && read.value.ink)).toEqual([
      { ...kept, highlight: 'yellow' },
      { ...kept, highlight: 'yellow' },
      { ...kept, highlight: 'pink' },
    ]);
  });

  it('keeps the tool "Sélection" with the ink settings, read back after a reload; an unknown tool is still refused', async () => {
    const database = openDatabase();
    const selecting = { color: 'red', eraser: 'part', highlight: 'green', tool: 'select', width: 'thin' } as const;
    await createSettingsRepository(database).write({ key: 'ink', value: selecting });

    const read = await createSettingsRepository(database).readAll();

    expect(read.ok && read.value.ink).toEqual(selecting);
    expect(isInkSettings(selecting)).toBe(true);
    expect(isInkSettings({ ...selecting, tool: 'lasso' })).toBe(false);
  });
});

describe('setting guards', () => {
  it('accepts a whole layout, and refuses one whose focus or pane count does not fit its mode', () => {
    expect(isLayoutState(LAYOUT)).toBe(true);
    expect(isLayoutState({ ...LAYOUT, focusedPaneId: 'pane-9' })).toBe(false);
    expect(isLayoutState({ ...LAYOUT, mode: 'single' })).toBe(false);
    expect(isLayoutState({ ...LAYOUT, ratio: Number.NaN })).toBe(false);
  });

  it('refuses a divider the teacher could not have set, and a third pane', () => {
    expect(isLayoutState({ ...LAYOUT, ratio: 0 })).toBe(false);
    expect(isLayoutState({ ...LAYOUT, ratio: 5 })).toBe(false);
    expect(isLayoutState({ ...LAYOUT, panes: [...LAYOUT.panes, { appId: 'launcher', id: 'pane-3' }] })).toBe(false);
  });

  it('accepts the tools, colours and widths the toolbox offers, and nothing else', () => {
    const settings = { color: 'red', eraser: 'stroke', highlight: 'pink', tool: 'highlighter', width: 'thick' };
    expect(isInkSettings(settings)).toBe(true);
    expect(isInkSettings({ ...settings, tool: 'laser' })).toBe(false);
    expect(isInkSettings({ ...settings, eraser: 'sponge' })).toBe(false);
    expect(isInkSettings({ ...settings, highlight: 'red' })).toBe(false);
  });

  it('keeps the tool and width of a colour the dock no longer has, which gives way to black', () => {
    expect(withKnownInkColor({ color: 'yellow', tool: 'highlighter', width: 'thick' })).toEqual({
      color: 'black',
      tool: 'highlighter',
      width: 'thick',
    });
    expect(withKnownInkColor({ color: 'red', tool: 'pen', width: 'thin' })).toEqual({
      color: 'red',
      tool: 'pen',
      width: 'thin',
    });
    expect(isInkSettings(withKnownInkColor({ color: 'white', eraser: 'part', tool: 'laser', width: 'thick' }))).toBe(
      false,
    );
    expect(withKnownInkColor(undefined)).toBeUndefined();
  });
});

describe('settings service', () => {
  afterEach(async () => {
    await Promise.all(databases.splice(0).map((database) => database.delete()));
  });

  it('answers at once once loaded, and keeps what is set for the next visit', async () => {
    const database = openDatabase();
    const onError = vi.fn();
    const first = createSettingsService({ onError, repository: createSettingsRepository(database) });
    await first.load();

    first.set('locale', 'de');
    expect(first.get('locale')).toBe('de');
    await vi.waitFor(async () => {
      const next = createSettingsService({ onError, repository: createSettingsRepository(database) });
      await next.load();
      expect(next.get('locale')).toBe('de');
    });
    expect(onError).not.toHaveBeenCalled();
  });

  it('says when a setting could not be written, and still answers with it', async () => {
    const onError = vi.fn();
    const service = createSettingsService({
      onError,
      repository: {
        readAll: () => Promise.resolve({ ok: true, value: {} }),
        write: () => Promise.resolve({ error: 'failed', ok: false }),
      },
    });

    service.set('locale', 'de');

    expect(service.get('locale')).toBe('de');
    await vi.waitFor(() => expect(onError).toHaveBeenCalledWith('failed'));
  });
});
