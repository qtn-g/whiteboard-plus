import { describe, expect, it } from 'vitest';

import { backgroundOf, chooseBoard, createBoard, numberSameNames } from '../../src/apps/whiteboard/whiteboard.rules';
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

const listedFirst = ['recent', 'older', 'oldest'];

describe('chooseBoard', () => {
  const none = new Set<string>();

  it('opens the board the pane showed last', () => {
    expect(chooseBoard({ ids: listedFirst, remembered: 'older', reserved: none, taken: none })).toBe('older');
  });

  it('else the one changed last, never one another pane shows', () => {
    expect(chooseBoard({ ids: listedFirst, remembered: undefined, reserved: none, taken: none })).toBe('recent');
    const shown = new Set(['recent']);
    expect(chooseBoard({ ids: listedFirst, remembered: 'recent', reserved: shown, taken: shown })).toBe('older');
  });

  it('leaves another pane the board it remembers, while that pane loads', () => {
    const otherPaneRemembers = new Set(['recent']);
    expect(chooseBoard({ ids: listedFirst, remembered: 'gone', reserved: otherPaneRemembers, taken: none })).toBe(
      'older',
    );
  });

  it('gives none when every board is shown elsewhere, or there is none', () => {
    const only = new Set(['only']);
    expect(chooseBoard({ ids: ['only'], remembered: undefined, reserved: only, taken: only })).toBeUndefined();
    expect(chooseBoard({ ids: [], remembered: undefined, reserved: none, taken: none })).toBeUndefined();
  });
});

describe('numberSameNames', () => {
  it('numbers the boards that share a name, the first created 1', () => {
    const boards = [
      { ...board('later'), createdAt: 20 },
      { ...board('first'), createdAt: 10 },
      { ...board('alone'), createdAt: 90 },
    ];
    const nameOf = (each: Board): string => (each.createdAt < 60 ? 'same minute' : 'another minute');

    expect([...numberSameNames({ boards, nameOf })]).toEqual([
      ['first', 1],
      ['later', 2],
    ]);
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
    get: () => Promise.resolve({ ok: true, value: undefined }),
    ids: () => Promise.resolve({ ok: true, value: [] }),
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
    expect([...store.reservedFrom('pane-1')]).toEqual(['b']);
    store.release('pane-2');
    expect([...store.takenFrom('pane-1')]).toEqual([]);
    expect(store.remembered('pane-2')).toBeUndefined();
  });

  it('reserves the board another pane remembers, until that pane shows it', () => {
    const settings = memorySettings();
    settings.set('boardOfPane', { 'pane-1': 'a', 'pane-2': 'b' });
    const store = createBoardStore({ repository, settings });

    expect([...store.reservedFrom('pane-2')]).toEqual(['a']);
    expect([...store.takenFrom('pane-2')]).toEqual([]);
  });
});

describe('backgroundOf', () => {
  it('starts a new board on the dots', () => {
    expect(backgroundOf(createBoard(1))).toBe('dots');
  });

  it('reads a board kept before boards had a background as the dots it showed', () => {
    const { background: _none, ...old } = createBoard(1);

    expect(backgroundOf(old)).toBe('dots');
  });

  it('keeps the background a board was given', () => {
    expect(backgroundOf({ ...createBoard(1), background: 'staff' })).toBe('staff');
  });
});
