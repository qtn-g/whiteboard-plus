import { Jadis } from '@jadis/core';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { WbWhiteboardApp } from '../../src/apps/whiteboard/whiteboard-app';
import { DEFAULT_INK_SETTINGS } from '../../src/ink/ink.constants';
import { downloadCanvas } from '../../src/ink/ink-download';
import { createBoardStore } from '../../src/services/boards/boards.service';
import { inkTargets } from '../../src/services/ink-target/ink-target.service';
import { layout } from '../../src/services/layout/layout.service';
import { screenShare } from '../../src/services/screen-share/screen-share.service';
import { worksheets } from '../../src/services/worksheets/worksheets.service';
import { pointer } from './support/pointer';

vi.mock('../../src/ink/ink-download', async (original) => ({ ...(await original()), downloadCanvas: vi.fn() }));

// A toast needs browser features jsdom lacks; what the teacher is told is not what these tests check.
vi.mock('../../src/services/settings/settings.service', async (original) => ({
  ...(await original()),
  warnStorageFailed: vi.fn(),
}));

import type { WbBoardList } from '../../src/apps/whiteboard/board-list';
import type { WbInkSurface } from '../../src/ink/ink-surface';
import type { BoardStore } from '../../src/types/boards.types';
import type { InkTarget } from '../../src/types/ink-target.types';
import type { Result } from '../../src/types/result.types';
import type { Board, BoardId, StorageError } from '../../src/types/storage.types';

/** A Mac whose browser keeps nothing: every read and write fails. */
const macWithoutStorage = (): BoardStore => {
  const failed = <T>(): Promise<Result<T, StorageError>> => Promise.resolve({ error: 'unavailable', ok: false });
  return createBoardStore({
    repository: { get: failed, ids: failed, list: failed, remove: failed, save: failed },
    settings: { get: () => undefined, set: () => undefined },
  });
};

/** A Mac that keeps its boards in memory, and remembers each board as it was written. */
const macInMemory = (): { readonly boards: BoardStore; readonly written: Board[] } => {
  const kept = new Map<BoardId, Board>();
  const written: Board[] = [];
  const stored = <T>(value: T): Promise<Result<T, StorageError>> => Promise.resolve({ ok: true, value });
  const boards = createBoardStore({
    repository: {
      get: (id) => stored(kept.get(id)),
      ids: () => stored([...kept.keys()]),
      list: () => stored([...kept.values()]),
      remove: (id) => stored(void kept.delete(id)),
      save: (board) => {
        kept.set(board.id, board);
        written.push(board);
        return stored(undefined);
      },
    },
    settings: { get: () => undefined, set: () => undefined },
  });
  return { boards, written };
};

const openWhiteboard = async (boards?: BoardStore) => {
  const app = new WbWhiteboardApp();
  if (boards) {
    app.appContext = {
      boards,
      layout,
      offerInk: () => undefined,
      paneId: 'pane-1',
      screenShare,
      showHeading: () => undefined,
      worksheets,
    };
  }
  document.body.appendChild(app);
  await Jadis.settled();
  const surface = app.shadowRoot?.querySelector<WbInkSurface>('wb-ink-surface');
  const canvas = surface?.shadowRoot?.querySelector('.live');
  if (!(surface && canvas)) {
    throw new Error('No canvas to draw on.');
  }
  const draw = (at: readonly [number, number]): void => {
    pointer(canvas).down(at);
    pointer(canvas).up(at);
  };
  /** A finger from one point to the next, and up: a stroke, a loop, a drag. */
  const trace = (...points: readonly (readonly [number, number])[]): void => {
    const [first, ...rest] = points;
    const finger = pointer(canvas);
    finger.down(first ?? [0, 0]);
    finger.move(...rest);
    finger.up(rest.at(-1) ?? first ?? [0, 0]);
  };
  const slide = (deltaX: number, deltaY: number): void => {
    canvas.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaX, deltaY }));
  };
  return { app, draw, slide, surface, trace };
};

/** The pictures "Enregistrer" downloaded, by their size in pixels, and their names. */
const downloaded = (): { readonly size: readonly [number, number]; readonly name: string }[] =>
  vi.mocked(downloadCanvas).mock.calls.map(([canvas, name]) => ({ name, size: [canvas.width, canvas.height] }));

describe('wb-whiteboard-app', () => {
  let attachment = new AbortController();

  beforeAll(() => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  });

  afterEach(() => {
    attachment.abort();
    attachment = new AbortController();
    inkTargets.choose(DEFAULT_INK_SETTINGS);
    document.body.replaceChildren();
    vi.mocked(downloadCanvas).mockClear();
    vi.useRealTimers();
  });

  it('draws with the colour chosen in the dock, and undoes from it', async () => {
    const { app, draw, surface } = await openWhiteboard();
    inkTargets.attach(app, { signal: attachment.signal });

    inkTargets.choose({ color: 'blue' });
    draw([10, 10]);

    expect(surface.strokes()[0]?.color).toBe('#1d4ed8');
    expect(inkTargets.current().target).toEqual({
      canRedo: false,
      canUndo: true,
      frame: 'none',
      isEmpty: false,
      page: { background: 'dots', instruments: [] },
      save: 'ready',
      zoom: 1,
    });
    inkTargets.run('undo');
    expect(surface.strokes()).toEqual([]);
    expect(inkTargets.current().target?.canRedo).toBe(true);
  });

  it('greys "Enregistrer" on an empty board, turns it on with the first stroke, and greys it after "Tout effacer"', async () => {
    const { app, draw } = await openWhiteboard();
    inkTargets.attach(app, { signal: attachment.signal });
    expect(inkTargets.current().target?.save).toBe('empty');

    draw([10, 10]);
    expect(inkTargets.current().target?.save).toBe('ready');

    inkTargets.run('clear');
    expect(inkTargets.current().target?.save).toBe('empty');
  });

  it('downloads the whole board as a PNG within the tap, named with the date and time, sharp enough to print', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 21, 14, 30));
    const { app, draw } = await openWhiteboard();
    inkTargets.attach(app, { signal: attachment.signal });
    draw([300, 200]);

    inkTargets.run('save');

    expect(downloaded()).toEqual([{ name: 'Whiteboard+ 2026-12-21 14.30.png', size: [2560, 1600] }]);
  });

  it('saves the same picture zoomed in and slid as at 100 %: the whole board, not the view', async () => {
    const { app, draw, slide } = await openWhiteboard();
    inkTargets.attach(app, { signal: attachment.signal });
    draw([1497, 897]);
    inkTargets.run('save');

    inkTargets.run('zoomIn');
    inkTargets.run('zoomIn');
    slide(400, 300);
    expect(inkTargets.current().target?.zoom).toBeGreaterThan(1);
    inkTargets.run('save');

    const [atFull, zoomed] = downloaded();
    expect(atFull?.size).toEqual([3080, 1880]);
    expect(zoomed?.size).toEqual(atFull?.size);
  });

  it('saves the picture with its ink also when the Mac failed to keep the board', async () => {
    const { app, draw } = await openWhiteboard(macWithoutStorage());
    await vi.waitFor(() => expect(app.classList.contains('ready')).toBe(true));
    inkTargets.attach(app, { signal: attachment.signal });
    draw([1497, 897]);
    await vi.waitFor(() => expect(app.hasInk()).toBe(true));

    inkTargets.run('save');

    expect(downloaded().map(({ size }) => size)).toEqual([[3080, 1880]]);
  });

  describe('with "Sélection"', () => {
    /** Two dots and a line on a board read from a Mac that keeps it, "Sélection" chosen, a loop round the line. */
    const selectOnAKeptBoard = async () => {
      const mac = macInMemory();
      const opened = await openWhiteboard(mac.boards);
      await vi.waitFor(() => expect(opened.app.classList.contains('ready')).toBe(true));
      inkTargets.attach(opened.app, { signal: attachment.signal });
      opened.draw([10, 10]);
      opened.trace([100, 100], [200, 100]);
      inkTargets.choose({ tool: 'select' });
      opened.trace([80, 80], [220, 80], [220, 120], [80, 120]);
      await vi.waitFor(() => expect(mac.written.at(-1)?.strokes).toBe(opened.surface.strokes()));
      return { ...mac, ...opened };
    };

    it('writes the board with its strokes alone while a selection shows: no frame, no loop', async () => {
      const { surface, trace, written } = await selectOnAKeptBoard();
      expect(surface.selectedStrokes()).toHaveLength(1);
      const before = written.at(-1);

      trace([150, 100], [150, 200]);
      document.dispatchEvent(new Event('visibilitychange'));

      expect(before?.strokes).toHaveLength(2);
      expect(written.at(-1)?.strokes).toBe(surface.strokes());
      expect(written.at(-1)?.strokes.map((stroke) => Object.keys(stroke).toSorted())).toEqual([
        ['color', 'points', 'size', 'tool'],
        ['color', 'points', 'size', 'tool'],
      ]);
      inkTargets.choose({ tool: 'pen' });
      document.dispatchEvent(new Event('visibilitychange'));
      expect(written.at(-1)?.strokes).toBe(surface.strokes());
    });

    it('recolours the selection with a colour tapped in its bar, written to the board, the pen keeping its own', async () => {
      const { surface, written } = await selectOnAKeptBoard();

      surface.shadowRoot?.querySelector<HTMLButtonElement>('.colors [aria-label="Rouge"]')?.click();

      expect(surface.strokes().map((stroke) => stroke.color)).toEqual(['#1f2328', '#dc2626']);
      await vi.waitFor(() => expect(written.at(-1)?.strokes).toBe(surface.strokes()));
      expect(inkTargets.current().settings.color).toBe('black');
    });

    it('lets go of the selection when another board opens, and when the dock drives another ink', async () => {
      const { app, surface, trace, written } = await selectOnAKeptBoard();
      const list = app.shadowRoot?.querySelector<WbBoardList>('wb-board-list');

      list?.events.emit('open', written.at(-1)?.id ?? '');
      await vi.waitFor(() => expect(surface.selectedStrokes()).toEqual([]));

      trace([80, 80], [220, 80], [220, 120], [80, 120]);
      expect(surface.selectedStrokes()).toHaveLength(1);
      const other: InkTarget = {
        inkState: () => app.inkState(),
        releaseInk: () => undefined,
        runInk: () => undefined,
        useInkSettings: () => undefined,
      };
      inkTargets.attach(other, { signal: attachment.signal });
      expect(surface.selectedStrokes()).toEqual([]);
    });
  });
});
