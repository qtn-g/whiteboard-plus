import { Jadis } from '@jadis/core';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { WbBoardList } from '../../src/apps/whiteboard/board-list';
import { notifier } from '../../src/services/notifier/notifier.service';
import { stubModalDialogs } from './support/fake-capture';

import type { JlBadge, JlButton } from '@syware/jlib';
import type { Board } from '../../src/types/storage.types';

const board = (id: string): Board => ({ createdAt: 0, id, strokes: [], updatedAt: 0 });

const BOARDS = [board('here'), board('beside'), board('free')];

const renderList = async () => {
  const list = document.body.appendChild(new WbBoardList());
  await Jadis.settled();
  const heard: string[] = [];
  list.events.register('open', (id) => heard.push(`open ${id}`));
  list.events.register('create', () => heard.push('create'));
  list.events.register('remove', (id) => heard.push(`remove ${id}`));
  list.show({ boards: BOARDS, currentId: 'here', taken: new Set(['beside']) });
  const tiles = (): HTMLElement[] => [...(list.shadowRoot?.querySelectorAll<HTMLElement>('.board') ?? [])];
  return { heard, list, tiles };
};

const openOf = (tile: HTMLElement | undefined): HTMLButtonElement | null | undefined =>
  tile?.querySelector<HTMLButtonElement>('.open');

const removeOf = (tile: HTMLElement | undefined): JlButton | null | undefined =>
  tile?.querySelector<JlButton>('.remove');

describe('wb-board-list', () => {
  beforeAll(() => {
    stubModalDialogs();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    document.body.replaceChildren();
  });

  it('shows a new board first, then each board, saying which one is shown here and which beside', async () => {
    const { list, tiles } = await renderList();

    expect(list.shadowRoot?.querySelector('.boards')?.firstElementChild?.textContent).toBe('Nouveau tableau');
    expect(tiles().map((tile) => tile.querySelector<JlBadge>('jl-badge')?.label.get() ?? '')).toEqual([
      'Ouvert ici',
      'Ouvert à côté',
      '',
    ]);
  });

  it('opens a board with a tap on its tile, or starts a new one; the one shown here only closes the list', async () => {
    const { heard, list, tiles } = await renderList();

    openOf(tiles()[2])?.click();
    openOf(tiles()[0])?.click();
    list.shadowRoot?.querySelector<HTMLButtonElement>('.create')?.click();

    expect(heard).toEqual(['open free', 'create']);
  });

  it('neither opens nor removes the board shown beside', async () => {
    const { tiles } = await renderList();

    expect([openOf(tiles()[1])?.disabled, removeOf(tiles()[1])?.disabled.get()]).toEqual([true, true]);
  });

  it('removes a board once the teacher says so', async () => {
    const confirm = vi.spyOn(notifier, 'confirm').mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    const { heard, tiles } = await renderList();

    removeOf(tiles()[2])?.events.emit('press');
    await vi.waitFor(() => expect(confirm).toHaveBeenCalledOnce());
    removeOf(tiles()[2])?.events.emit('press');

    await vi.waitFor(() => expect(heard).toEqual(['remove free']));
    expect(tiles()[2]?.querySelector('.remove .sr-only')?.textContent).toMatch(/^Supprimer « Tableau du /u);
  });
});
