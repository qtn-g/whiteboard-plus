import { describe, expect, it, vi } from 'vitest';

import { createInkGuard } from '../../src/services/ink-guard/ink-guard.service';
import { openApp, split, unsplit } from '../../src/services/layout/layout.rules';
import { LAUNCHER_APP_ID } from '../../src/shared.constants';

import type { LayoutState } from '../../src/types/layout.types';

const SPLIT: LayoutState = {
  focusedPaneId: 'pane-1',
  mode: 'split',
  panes: [
    { appId: 'whiteboard', id: 'pane-1' },
    { appId: 'screen', id: 'pane-2' },
  ],
  ratio: 0.5,
};

const guardOver = (state: LayoutState) => {
  const ask = vi.fn(() => Promise.resolve(true));
  return { ask, guard: createInkGuard({ ask, layout: { current: () => state } }) };
};

describe('createInkGuard', () => {
  it('says a change loses ink when it takes away a pane that holds some', () => {
    const { guard } = guardOver(SPLIT);
    guard.track({ hasInk: () => true, paneId: () => 'pane-1' }, new AbortController().signal);

    expect(guard.losesInk((state) => openApp(state, { appId: LAUNCHER_APP_ID, paneId: 'pane-1' }))).toBe(true);
    expect(guard.losesInk((state) => unsplit(state, 'pane-2'))).toBe(true);
  });

  it('lets through what keeps the pane with ink, and panes without ink', () => {
    const { guard } = guardOver(SPLIT);
    guard.track({ hasInk: () => true, paneId: () => 'pane-1' }, new AbortController().signal);
    guard.track({ hasInk: () => false, paneId: () => 'pane-2' }, new AbortController().signal);

    expect(guard.losesInk((state) => unsplit(state, 'pane-1'))).toBe(false);
    expect(guard.losesInk((state) => openApp(state, { appId: LAUNCHER_APP_ID, paneId: 'pane-2' }))).toBe(false);
    expect(guard.losesInk((state) => openApp(state, { appId: 'whiteboard', paneId: 'pane-1' }))).toBe(false);
  });

  it('forgets a pane once its signal aborts', () => {
    const { guard } = guardOver(SPLIT);
    const gone = new AbortController();
    guard.track({ hasInk: () => true, paneId: () => 'pane-1' }, gone.signal);

    gone.abort();

    expect(guard.losesInk((state) => unsplit(state, 'pane-2'))).toBe(false);
  });

  it('says whether any pane holds ink, as a reload loses every pane', () => {
    const { guard } = guardOver(SPLIT);
    guard.track({ hasInk: () => false, paneId: () => 'pane-1' }, new AbortController().signal);
    expect(guard.holdsInk()).toBe(false);

    guard.track({ hasInk: () => true, paneId: () => 'pane-2' }, new AbortController().signal);

    expect(guard.holdsInk()).toBe(true);
  });

  it('asks with what it is given', async () => {
    const { ask, guard } = guardOver(split(SPLIT, 'screen'));

    await expect(guard.ask()).resolves.toBe(true);
    expect(ask).toHaveBeenCalledOnce();
  });
});
