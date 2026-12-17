import { describe, expect, it } from 'vitest';

import { chooseBoard, createBoard } from '../../src/apps/whiteboard/whiteboard.rules';
import { createBoardStore } from '../../src/services/boards/boards.service';

import type { Board, BoardRepository, Settings, SettingsService } from '../../src/types/storage.types';

const board = (id: string): Board => ({ createdAt: 0, id, strokes: [], updatedAt: 0 });

const memorySettings = (): Pick<SettingsService, 'get' | 'set'> => {
  let kept: Partial<Settings> = {};
  return {
    get: (key) => kept[key],
    set: (key, value) => {
      kept = { ...kept, [key]: value };
    },
  };
};

const listedFirst = [board('recent'), board('older'), board('oldest')];

describe('chooseBoard', () => {
  it('opens the board the pane showed last', () => {
    expect(chooseBoard({ boards: listedFirst, remembered: 'older', taken: new Set() })?.id).toBe('older');
  });

  it('else the one changed last, never one another pane shows', () => {
    expect(chooseBoard({ boards: listedFirst, remembered: undefined, taken: new Set() })?.id).toBe('recent');
    expect(chooseBoard({ boards: listedFirst, remembered: 'recent', taken: new Set(['recent']) })?.id).toBe('older');
  });

  it('gives none when every board is shown elsewhere, or there is none', () => {
    expect(chooseBoard({ boards: [board('only')], remembered: undefined, taken: new Set(['only']) })).toBeUndefined();
    expect(chooseBoard({ boards: [], remembered: undefined, taken: new Set() })).toBeUndefined();
  });
});

describe('createBoard', () => {
  it('starts empty, with an id of its own', () => {
    const [first, second] = [createBoard(5), createBoard(5)];

    expect(first).toMatchObject({ createdAt: 5, strokes: [], updatedAt: 5 });
    expect(first.id).not.toBe(second.id);
  });
});

describe('createBoardStore', () => {
  const repository: BoardRepository = {
    list: () => Promise.resolve({ ok: true, value: [] }),
    remove: () => Promise.resolve({ ok: true, value: undefined }),
    save: () => Promise.resolve({ ok: true, value: undefined }),
  };

  it('remembers the board of each pane, and says which boards the other panes show', () => {
    const store = createBoardStore({ repository, settings: memorySettings() });

    store.claim({ boardId: 'a', paneId: 'pane-1' });
    store.claim({ boardId: 'b', paneId: 'pane-2' });

    expect(store.remembered('pane-1')).toBe('a');
    expect([...store.takenFrom('pane-1')]).toEqual(['b']);
    store.release('pane-2');
    expect([...store.takenFrom('pane-1')]).toEqual([]);
    expect(store.remembered('pane-2')).toBe('b');
  });
});
