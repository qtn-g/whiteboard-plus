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

import type { WbInkSurface } from '../../src/ink/ink-surface';
import type { BoardStore } from '../../src/types/boards.types';
import type { Result } from '../../src/types/result.types';
import type { StorageError } from '../../src/types/storage.types';

/** A Mac whose browser keeps nothing: every read and write fails. */
const macWithoutStorage = (): BoardStore => {
  const failed = <T>(): Promise<Result<T, StorageError>> => Promise.resolve({ error: 'unavailable', ok: false });
  return createBoardStore({
    repository: { get: failed, ids: failed, list: failed, remove: failed, save: failed },
    settings: { get: () => undefined, set: () => undefined },
  });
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
  const slide = (deltaX: number, deltaY: number): void => {
    canvas.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaX, deltaY }));
  };
  return { app, draw, slide, surface };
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
      page: { background: 'dots', hasSetSquare: false },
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
});
