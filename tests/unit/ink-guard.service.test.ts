import { describe, expect, it, vi } from 'vitest';

import { createInkGuard } from '../../src/services/ink-guard/ink-guard.service';
import { openApp, split, unsplit } from '../../src/services/layout/layout.rules';
import { LAUNCHER_APP_ID } from '../../src/shared.constants';

import type { PaneInk } from '../../src/types/ink-guard.types';
import type { LayoutState } from '../../src/types/layout.types';
import type { Question } from '../../src/types/notifier.types';

const SPLIT: LayoutState = {
  focusedPaneId: 'pane-1',
  mode: 'split',
  panes: [
    { appId: 'whiteboard', id: 'pane-1' },
    { appId: 'screen', id: 'pane-2' },
  ],
  ratio: 0.5,
};

const USUAL: Question = {
  cancelLabel: 'Garder',
  confirmLabel: 'Effacer',
  heading: 'Effacer le dessin ?',
  text: 'Le dessin sera perdu.',
  tone: 'danger',
};
const STOP: Question = { ...USUAL, confirmLabel: 'Arrêter et effacer', heading: 'Arrêter le partage ?' };

const guardOver = (state: LayoutState) => {
  const confirm = vi.fn((_question: Question) => Promise.resolve(true));
  return { ask: confirm, guard: createInkGuard({ confirm, layout: { current: () => state }, question: () => USUAL }) };
};

const paneOf = ({ hasInk, id, question }: { hasInk: boolean; id: string; question?: Question }): PaneInk => ({
  hasInk: () => hasInk,
  lossQuestion: () => question,
  paneId: () => id,
});

describe('createInkGuard', () => {
  it('says a change loses ink when it takes away a pane that holds some', () => {
    const { guard } = guardOver(SPLIT);
    guard.track(paneOf({ hasInk: true, id: 'pane-1' }), new AbortController().signal);

    expect(guard.losesInk((state) => openApp(state, { appId: LAUNCHER_APP_ID, paneId: 'pane-1' }))).toBe(true);
    expect(guard.losesInk((state) => unsplit(state, 'pane-2'))).toBe(true);
  });

  it('lets through what keeps the pane with ink, and panes without ink', () => {
    const { guard } = guardOver(SPLIT);
    guard.track(paneOf({ hasInk: true, id: 'pane-1' }), new AbortController().signal);
    guard.track(paneOf({ hasInk: false, id: 'pane-2' }), new AbortController().signal);

    expect(guard.losesInk((state) => unsplit(state, 'pane-1'))).toBe(false);
    expect(guard.losesInk((state) => openApp(state, { appId: LAUNCHER_APP_ID, paneId: 'pane-2' }))).toBe(false);
    expect(guard.losesInk((state) => openApp(state, { appId: 'whiteboard', paneId: 'pane-1' }))).toBe(false);
  });

  it('forgets a pane once its signal aborts', () => {
    const { guard } = guardOver(SPLIT);
    const gone = new AbortController();
    guard.track(paneOf({ hasInk: true, id: 'pane-1' }), gone.signal);

    gone.abort();

    expect(guard.losesInk((state) => unsplit(state, 'pane-2'))).toBe(false);
  });

  it('says whether any pane holds ink, as a reload loses every pane', () => {
    const { guard } = guardOver(SPLIT);
    guard.track(paneOf({ hasInk: false, id: 'pane-1' }), new AbortController().signal);
    expect(guard.holdsInk()).toBe(false);

    guard.track(paneOf({ hasInk: true, id: 'pane-2' }), new AbortController().signal);

    expect(guard.holdsInk()).toBe(true);
  });

  it('asks the usual question', async () => {
    const { ask, guard } = guardOver(split(SPLIT, 'screen'));

    await expect(guard.ask()).resolves.toBe(true);
    expect(ask).toHaveBeenCalledExactlyOnceWith(USUAL);
  });

  it('asks before a change in the words of the app that loses its ink', async () => {
    const { ask, guard } = guardOver(SPLIT);
    guard.track(paneOf({ hasInk: true, id: 'pane-2', question: STOP }), new AbortController().signal);

    await guard.askBefore((state) => unsplit(state, 'pane-1'));

    expect(ask).toHaveBeenCalledExactlyOnceWith(STOP);
  });

  it('asks the usual question when the pane losing ink has no words of its own', async () => {
    const { ask, guard } = guardOver(SPLIT);
    guard.track(paneOf({ hasInk: true, id: 'pane-1' }), new AbortController().signal);
    guard.track(paneOf({ hasInk: true, id: 'pane-2', question: STOP }), new AbortController().signal);

    await guard.askBefore((state) => unsplit(state, 'pane-2'));

    expect(ask).toHaveBeenCalledExactlyOnceWith(USUAL);
  });

  it('does not take the words of a pane that keeps its ink, or has none', async () => {
    const { ask, guard } = guardOver(SPLIT);
    guard.track(paneOf({ hasInk: false, id: 'pane-2', question: STOP }), new AbortController().signal);

    await guard.askBefore((state) => unsplit(state, 'pane-1'));

    expect(ask).toHaveBeenCalledExactlyOnceWith(USUAL);
  });
});
