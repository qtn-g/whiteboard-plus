import { Jadis } from '@jadis/core';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { createBoard } from '../../src/apps/whiteboard/whiteboard.rules';
import { WbWhiteboardApp } from '../../src/apps/whiteboard/whiteboard-app';
import { createBoardStore } from '../../src/services/boards/boards.service';
import { layout } from '../../src/services/layout/layout.service';
import { screenShare } from '../../src/services/screen-share/screen-share.service';
import { createBoardRepository } from '../../src/services/storage/board.repository';
import { WbDatabase } from '../../src/services/storage/database';
import { worksheets } from '../../src/services/worksheets/worksheets.service';
import { stubModalDialogs } from './support/fake-capture';
import { pointer } from './support/pointer';

// A toast needs browser features jsdom lacks; what the teacher is told is not what these tests check.
vi.mock('../../src/services/settings/settings.service', async (original) => ({
  ...(await original()),
  warnStorageFailed: vi.fn(),
}));

import type { WbBoardList } from '../../src/apps/whiteboard/board-list';
import type { WbInkSurface } from '../../src/ink/ink-surface';
import type { PaneHeading } from '../../src/types/app.types';
import type { BoardStore } from '../../src/types/boards.types';
import type { PaneId } from '../../src/types/layout.types';
import type { Result } from '../../src/types/result.types';
import type { Board, Settings, SettingsService, StorageError } from '../../src/types/storage.types';

const memorySettings = (): Pick<SettingsService, 'get' | 'set'> => {
  let kept: Partial<Settings> = {};
  return {
    get: (key) => kept[key],
    set: (key, value) => {
      kept = { ...kept, [key]: value };
    },
  };
};

const databases: WbDatabase[] = [];

/** The boards of one Mac: a database of its own, and what the panes showed. */
const createMac = (settings = memorySettings()): BoardStore => {
  const database = new WbDatabase(`test-${crypto.randomUUID()}`);
  databases.push(database);
  return createBoardStore({ repository: createBoardRepository(database), settings });
};

/** A Mac whose browser keeps nothing: every read and write fails. */
const createMacWithoutStorage = (): BoardStore => {
  const failed = <T>(): Promise<Result<T, StorageError>> => Promise.resolve({ error: 'unavailable', ok: false });
  return createBoardStore({
    repository: { get: failed, ids: failed, list: failed, remove: failed, save: failed },
    settings: memorySettings(),
  });
};

/** What the whiteboards told their pane's header, the latest last. */
const headings: PaneHeading[] = [];

/** A whiteboard connected without waiting for its board. */
const connectWhiteboard = ({ boards, paneId }: { boards: BoardStore; paneId: PaneId }): WbWhiteboardApp => {
  const app = new WbWhiteboardApp();
  app.appContext = {
    boards,
    layout,
    offerInk: () => undefined,
    paneId,
    screenShare,
    showHeading: (heading) => headings.push(heading),
    worksheets,
  };
  document.body.append(app);
  return app;
};

const surfaceOf = (app: WbWhiteboardApp): WbInkSurface | null | undefined =>
  app.shadowRoot?.querySelector<WbInkSurface>('wb-ink-surface');

const openWhiteboard = async ({ boards, paneId }: { boards: BoardStore; paneId: PaneId }) => {
  const app = connectWhiteboard({ boards, paneId });
  await Jadis.settled();
  const surface = surfaceOf(app);
  const canvas = surface?.shadowRoot?.querySelector('.live');
  if (!(surface && canvas)) {
    throw new Error('The whiteboard has no surface.');
  }
  // The board is chosen once the database answers.
  await vi.waitFor(() => expect(boards.takenFrom('another pane').size).toBeGreaterThan(0));
  const draw = (at: readonly [number, number]): void => {
    pointer(canvas).down(at);
    pointer(canvas).up(at);
  };
  return { app, draw, surface };
};

const keptStrokeCounts = async (boards: BoardStore): Promise<number[]> => {
  const listed = await boards.list();
  return listed.ok ? listed.value.map((board) => board.strokes.length) : [];
};

describe('wb-whiteboard-app boards', () => {
  beforeAll(() => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    stubModalDialogs();
  });

  afterEach(async () => {
    headings.splice(0);
    document.body.replaceChildren();
    await Promise.all(databases.splice(0).map((database) => database.delete()));
  });

  it('keeps what is drawn, and shows it again in the same pane after a reload', async () => {
    const boards = createMac();
    const first = await openWhiteboard({ boards, paneId: 'pane-1' });

    first.draw([10, 10]);
    first.draw([20, 20]);
    await vi.waitFor(async () => expect(await keptStrokeCounts(boards)).toEqual([2]));
    first.app.remove();
    const again = await openWhiteboard({ boards, paneId: 'pane-1' });

    expect(again.surface.strokes()).toHaveLength(2);
  });

  it('writes what is drawn at once when the pane shows another app', async () => {
    const boards = createMac();
    const { app, draw } = await openWhiteboard({ boards, paneId: 'pane-1' });

    draw([10, 10]);
    app.remove();

    await vi.waitFor(async () => expect(await keptStrokeCounts(boards)).toEqual([1]));
  });

  it('keeps no empty board: a board is kept once it holds ink', async () => {
    const boards = createMac();
    const { app } = await openWhiteboard({ boards, paneId: 'pane-1' });

    app.remove();
    await Jadis.settled();

    expect(await keptStrokeCounts(boards)).toEqual([]);
  });

  it('never opens the board another pane shows', async () => {
    const boards = createMac();
    const left = await openWhiteboard({ boards, paneId: 'pane-1' });
    left.draw([10, 10]);
    await vi.waitFor(async () => expect(await keptStrokeCounts(boards)).toEqual([1]));

    const right = await openWhiteboard({ boards, paneId: 'pane-2' });

    expect(right.surface.strokes()).toEqual([]);
  });

  it('starts a new board from the list, and opens the earlier one again', async () => {
    const boards = createMac();
    const { app, draw, surface } = await openWhiteboard({ boards, paneId: 'pane-1' });
    const list = app.shadowRoot?.querySelector<WbBoardList>('wb-board-list');
    draw([10, 10]);
    await vi.waitFor(async () => expect(await keptStrokeCounts(boards)).toEqual([1]));
    const [earlier] = await listIds(boards);

    list?.events.emit('create');
    expect(surface.strokes()).toEqual([]);
    draw([30, 30]);
    draw([40, 40]);
    await vi.waitFor(async () => expect(await keptStrokeCounts(boards)).toEqual([2, 1]));

    list?.events.emit('open', earlier ?? '');
    await vi.waitFor(() => expect(surface.strokes()).toHaveLength(1));
  });

  it('opens the next board when the one shown is removed', async () => {
    const boards = createMac();
    const { app, draw, surface } = await openWhiteboard({ boards, paneId: 'pane-1' });
    const list = app.shadowRoot?.querySelector<WbBoardList>('wb-board-list');
    draw([10, 10]);
    await vi.waitFor(async () => expect(await keptStrokeCounts(boards)).toEqual([1]));
    list?.events.emit('create');
    draw([30, 30]);
    draw([40, 40]);
    await vi.waitFor(async () => expect(await keptStrokeCounts(boards)).toEqual([2, 1]));
    const [shown] = await listIds(boards);

    list?.events.emit('remove', shown ?? '');

    await vi.waitFor(async () => expect(await keptStrokeCounts(boards)).toEqual([1]));
    await vi.waitFor(() => expect(surface.strokes()).toHaveLength(1));
  });

  it('gives two panes that load at once two boards, each the one it remembers', async () => {
    const settings = memorySettings();
    const boards = createMac(settings);
    const kept = (id: string, updatedAt: number): Board => ({ createdAt: 0, id, strokes: [], updatedAt });
    await boards.save(kept('left board', 1));
    await boards.save(kept('right board', 2));
    // The left pane showed a board never drawn on, so never kept; the right one, the board changed last.
    settings.set('boardOfPane', { 'pane-1': 'never kept', 'pane-2': 'right board' });

    const left = connectWhiteboard({ boards, paneId: 'pane-1' });
    const right = connectWhiteboard({ boards, paneId: 'pane-2' });

    await vi.waitFor(() => expect(boards.remembered('pane-1')).toBe('left board'));
    expect(boards.remembered('pane-2')).toBe('right board');
    expect(left.classList.contains('ready')).toBe(true);
    expect(right.classList.contains('ready')).toBe(true);
  });

  it('never gives two panes that load at once, remembering nothing, the same board', async () => {
    const boards = createMac();
    await boards.save({ createdAt: 0, id: 'only board', strokes: [], updatedAt: 0 });

    connectWhiteboard({ boards, paneId: 'pane-1' });
    connectWhiteboard({ boards, paneId: 'pane-2' });

    await vi.waitFor(() => expect(boards.takenFrom('another pane').size).toBe(2));
    expect([boards.remembered('pane-1'), boards.remembered('pane-2')]).toContain('only board');
    expect(boards.remembered('pane-1')).not.toBe(boards.remembered('pane-2'));
  });

  it('takes no ink until its board is read, as the board would replace it', async () => {
    const boards = createMac();

    const app = connectWhiteboard({ boards, paneId: 'pane-1' });

    expect(app.classList.contains('ready')).toBe(false);
    await vi.waitFor(() => expect(app.classList.contains('ready')).toBe(true));
  });

  it('asks before leaving when the Mac keeps nothing', async () => {
    const boards = createMacWithoutStorage();
    const app = connectWhiteboard({ boards, paneId: 'pane-1' });
    await vi.waitFor(() => expect(app.classList.contains('ready')).toBe(true));
    const canvas = surfaceOf(app)?.shadowRoot?.querySelector('.live');
    if (!canvas) {
      throw new Error('The whiteboard has no surface.');
    }

    expect(app.hasInk()).toBe(false);
    pointer(canvas).down([10, 10]);
    pointer(canvas).up([10, 10]);

    expect(app.hasInk()).toBe(true);
  });

  it('names its board in the pane’s header, says it is kept once it is, and opens the list from there', async () => {
    const boards = createMac();
    const { app, draw } = await openWhiteboard({ boards, paneId: 'pane-1' });
    const list = app.shadowRoot?.querySelector<WbBoardList>('wb-board-list');
    if (!list) {
      throw new Error('The whiteboard has no board list.');
    }
    const showList = vi.spyOn(list, 'show');
    // A new board is kept once it holds ink: until then, the header says nothing of it.
    expect(headings.at(-1)).toMatchObject({ drawsOwnBar: false, status: '' });

    draw([10, 10]);
    await vi.waitFor(() => expect(headings.at(-1)?.status).toBe('Enregistré sur ce Mac'));
    const heading = headings.at(-1);

    expect(heading?.subject).toMatch(/^Tableau du /u);
    expect(heading?.action?.label).toBe('Tableaux');
    heading?.action?.run();

    await vi.waitFor(() => expect(showList).toHaveBeenCalledOnce());
  });

  it('says in the pane’s header when the Mac keeps nothing', async () => {
    const app = connectWhiteboard({ boards: createMacWithoutStorage(), paneId: 'pane-1' });

    await vi.waitFor(() => expect(app.classList.contains('ready')).toBe(true));

    expect(headings.at(-1)?.status).toBe('Pas enregistré sur ce Mac');
  });

  it('writes the strokes together once the hand rests', async () => {
    const boards = createMac();
    const { draw } = await openWhiteboard({ boards, paneId: 'pane-1' });
    const save = vi.spyOn(boards, 'save');

    draw([10, 10]);
    draw([20, 20]);
    expect(save).not.toHaveBeenCalled();

    await vi.waitFor(() => expect(save).toHaveBeenCalled());
    expect(save.mock.calls.map(([board]) => board.strokes.length)).toEqual([2]);
  });

  it('writes a stroke just drawn at once when the page or the pane is left', async () => {
    const boards = createMac();
    const { app, draw } = await openWhiteboard({ boards, paneId: 'pane-1' });
    const save = vi.spyOn(boards, 'save');

    draw([10, 10]);
    window.dispatchEvent(new Event('pagehide'));
    expect(save).toHaveBeenCalledTimes(1);

    draw([20, 20]);
    app.remove();
    // An element taken out settles first; the rest the hand would need is longer.
    await Jadis.settled();
    expect(save).toHaveBeenCalledTimes(2);
  });

  it('keeps each board’s own background, and shows it again with the board', async () => {
    const boards = createMac();
    const first = await openWhiteboard({ boards, paneId: 'pane-1' });

    first.draw([10, 10]);
    first.app.useBackground('writing');
    await vi.waitFor(async () => expect(await keptBackgrounds(boards)).toEqual(['writing']));
    first.app.remove();
    const again = await openWhiteboard({ boards, paneId: 'pane-1' });

    expect(again.app.inkState().page).toEqual({ background: 'writing', instruments: [] });
    expect(again.surface.paper.get()).toMatchObject({ kind: 'ruled' });
  });

  it('opens a board kept before boards had a background on the dots', async () => {
    const boards = createMac();
    const { background: _none, ...old } = createBoard(1);
    await boards.save({ ...old, strokes: [{ color: '#1f2328', points: [[1, 1]], size: 6, tool: 'pen' }] });

    const { app, surface } = await openWhiteboard({ boards, paneId: 'pane-1' });
    await vi.waitFor(() => expect(surface.strokes()).toHaveLength(1));

    expect(app.inkState().page).toEqual({ background: 'dots', instruments: [] });
    expect(surface.paper.get()).toEqual({ kind: 'dots', step: 32 });
  });

  it('keeps a new board with only a background chosen, written at once', async () => {
    const boards = createMac();
    const { app } = await openWhiteboard({ boards, paneId: 'pane-1' });
    const save = vi.spyOn(boards, 'save');

    app.useBackground('squares');

    expect(save).toHaveBeenCalledTimes(1);
    await vi.waitFor(async () => expect(await keptBackgrounds(boards)).toEqual(['squares']));
  });

  it('keeps the background through undo and clearing', async () => {
    const boards = createMac();
    const { app, draw } = await openWhiteboard({ boards, paneId: 'pane-1' });

    draw([10, 10]);
    app.useBackground('staff');
    app.runInk('undo');
    draw([10, 10]);
    app.runInk('clear');

    expect(app.inkState().page).toEqual({ background: 'staff', instruments: [] });
    await vi.waitFor(async () => expect(await keptBackgrounds(boards)).toEqual(['staff']));
  });

  it('lays the instruments over the board, never in it, and keeps them there as another board opens', async () => {
    const boards = createMac();
    const { app, draw, surface } = await openWhiteboard({ boards, paneId: 'pane-1' });

    app.runInk('setSquare');
    app.runInk('ruler');
    app.runInk('compass');
    // Far from the instruments, laid in the middle of a pane jsdom gives no size.
    draw([10, 400]);
    const instruments = surface.instruments.get();
    expect(app.inkState().page?.instruments).toEqual(['setSquare', 'ruler', 'compass']);
    await vi.waitFor(async () => expect(await keptStrokeCounts(boards)).toEqual([1]));
    const listed = await boards.list();
    expect(listed.ok && Object.keys(listed.value[0] ?? {}).sort()).toEqual([
      'background',
      'createdAt',
      'id',
      'strokes',
      'updatedAt',
    ]);

    app.shadowRoot?.querySelector<WbBoardList>('wb-board-list')?.events.emit('create');

    expect(surface.strokes()).toEqual([]);
    expect(surface.instruments.get()).toBe(instruments);
    app.runInk('setSquare');
    expect(app.inkState().page?.instruments).toEqual(['ruler', 'compass']);
  });
});

const keptBackgrounds = async (boards: BoardStore): Promise<(string | undefined)[]> => {
  const listed = await boards.list();
  return listed.ok ? listed.value.map((board) => board.background) : [];
};

const listIds = async (boards: BoardStore): Promise<string[]> => {
  const listed = await boards.list();
  return listed.ok ? listed.value.map((board) => board.id) : [];
};
