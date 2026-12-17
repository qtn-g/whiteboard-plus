import { Jadis } from '@jadis/core';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { WbWhiteboardApp } from '../../src/apps/whiteboard/whiteboard-app';
import { createBoardStore } from '../../src/services/boards/boards.service';
import { layout } from '../../src/services/layout/layout.service';
import { screenShare } from '../../src/services/screen-share/screen-share.service';
import { createBoardRepository } from '../../src/services/storage/board.repository';
import { WbDatabase } from '../../src/services/storage/database';
import { stubModalDialogs } from './support/fake-capture';
import { pointer } from './support/pointer';

import type { WbBoardList } from '../../src/apps/whiteboard/board-list';
import type { WbInkSurface } from '../../src/ink/ink-surface';
import type { BoardStore } from '../../src/types/boards.types';
import type { PaneId } from '../../src/types/layout.types';
import type { Settings, SettingsService } from '../../src/types/storage.types';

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
const createMac = (): BoardStore => {
  const database = new WbDatabase(`test-${crypto.randomUUID()}`);
  databases.push(database);
  return createBoardStore({ repository: createBoardRepository(database), settings: memorySettings() });
};

const openWhiteboard = async ({ boards, paneId }: { boards: BoardStore; paneId: PaneId }) => {
  const app = new WbWhiteboardApp();
  app.appContext = { boards, layout, paneId, screenShare };
  document.body.append(app);
  await Jadis.settled();
  const surface = app.shadowRoot?.querySelector<WbInkSurface>('wb-ink-surface');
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
});

const listIds = async (boards: BoardStore): Promise<string[]> => {
  const listed = await boards.list();
  return listed.ok ? listed.value.map((board) => board.id) : [];
};
