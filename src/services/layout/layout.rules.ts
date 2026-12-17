import { LAUNCHER_APP_ID } from '../../shared.constants';
import { LAYOUT_FIRST_PANE_ID, LAYOUT_PANE_ID_PREFIX, LAYOUT_RATIO } from './layout.constants';

import type { AppId } from '../../types/app.types';
import type { LayoutState, OpenAppRequest, Pane, PaneId } from '../../types/layout.types';

// Pure rules: each takes the layout and gives the next one, or the same object when nothing changes.

export const createInitialLayout = (): LayoutState => ({
  focusedPaneId: LAYOUT_FIRST_PANE_ID,
  mode: 'single',
  panes: [{ appId: LAUNCHER_APP_ID, id: LAYOUT_FIRST_PANE_ID }],
  ratio: LAYOUT_RATIO.default,
});

export const hasPane = (state: LayoutState, paneId: PaneId): boolean => state.panes.some((pane) => pane.id === paneId);

/** Whether a pane of the layout shows the app, shown or kept past the split view's two slots. */
export const showsApp = (state: LayoutState, appId: AppId): boolean => state.panes.some((pane) => pane.appId === appId);

/** The other pane of a split, the one a "close" keeps. */
export const findOtherPane = (state: LayoutState, paneId: PaneId): Pane | undefined =>
  state.panes.find((pane) => pane.id !== paneId);

/** A layout kept from an earlier visit, its panes on apps that no longer exist showing the launcher instead. */
export const withKnownApps = (state: LayoutState, isKnown: (appId: AppId) => boolean): LayoutState =>
  state.panes.every((pane) => isKnown(pane.appId))
    ? state
    : {
        ...state,
        panes: state.panes.map((pane) => (isKnown(pane.appId) ? pane : { ...pane, appId: LAUNCHER_APP_ID })),
      };

/** The panes a change takes away from the board: closed, or showing another app, so their app and its state go. */
export const discardedPanes = (before: LayoutState, after: LayoutState): readonly PaneId[] =>
  before.panes
    .filter((pane) => after.panes.find((next) => next.id === pane.id)?.appId !== pane.appId)
    .map((pane) => pane.id);

/** The smallest `pane-N` no pane uses: among n + 1 candidates, one is always free. */
const nextPaneId = (panes: readonly Pane[]): PaneId => {
  const used = new Set(panes.map((pane) => pane.id));
  const free = Array.from({ length: panes.length + 1 }, (_, index) => `${LAYOUT_PANE_ID_PREFIX}${index + 1}`).find(
    (id) => !used.has(id),
  );
  if (free === undefined) {
    throw new Error('No free pane id among n + 1 candidates: unreachable.');
  }
  return free;
};

const clampRatio = (ratio: number): number => Math.min(LAYOUT_RATIO.max, Math.max(LAYOUT_RATIO.min, ratio));

export const openApp = (state: LayoutState, { appId, paneId }: OpenAppRequest): LayoutState => {
  if (!hasPane(state, paneId)) {
    return state;
  }
  const showsApp = state.panes.some((pane) => pane.id === paneId && pane.appId === appId);
  if (showsApp) {
    return focus(state, paneId);
  }
  return {
    ...state,
    focusedPaneId: paneId,
    panes: state.panes.map((pane) => (pane.id === paneId ? { ...pane, appId } : pane)),
  };
};

export const split = (state: LayoutState, appId: AppId): LayoutState => {
  if (state.mode === 'split') {
    return state;
  }
  const pane: Pane = { appId, id: nextPaneId(state.panes) };
  return { ...state, focusedPaneId: pane.id, mode: 'split', panes: [...state.panes, pane] };
};

/**
 * Shows an app beside the one in use, and focuses it. In order: the pane that shows it already; a pane that shows the
 * launcher, since nothing is lost there; in single mode, a new pane on the left; in split mode, the pane not focused.
 */
export const showApp = (state: LayoutState, appId: AppId): LayoutState => {
  const shown = state.panes.find((pane) => pane.appId === appId);
  if (shown) {
    return focus(state, shown.id);
  }
  const empty = state.panes.find((pane) => pane.appId === LAUNCHER_APP_ID);
  if (empty) {
    return openApp(state, { appId, paneId: empty.id });
  }
  if (state.mode === 'single') {
    const pane: Pane = { appId, id: nextPaneId(state.panes) };
    return { ...state, focusedPaneId: pane.id, mode: 'split', panes: [pane, ...state.panes] };
  }
  const other = findOtherPane(state, state.focusedPaneId);
  return other ? openApp(state, { appId, paneId: other.id }) : state;
};

export const unsplit = (state: LayoutState, keepPaneId: PaneId): LayoutState => {
  if (state.mode === 'single' || !hasPane(state, keepPaneId)) {
    return state;
  }
  return {
    ...state,
    focusedPaneId: keepPaneId,
    mode: 'single',
    panes: state.panes.filter((pane) => pane.id === keepPaneId),
  };
};

export const closePane = (state: LayoutState, paneId: PaneId): LayoutState => {
  if (!hasPane(state, paneId)) {
    return state;
  }
  const other = findOtherPane(state, paneId);
  if (state.mode === 'split' && other) {
    return unsplit(state, other.id);
  }
  return openApp(state, { appId: LAUNCHER_APP_ID, paneId });
};

export const swap = (state: LayoutState): LayoutState => {
  if (state.mode === 'single') {
    return state;
  }
  return { ...state, panes: [...state.panes].reverse() };
};

export const setRatio = (state: LayoutState, ratio: number): LayoutState => {
  if (!Number.isFinite(ratio)) {
    return state;
  }
  const next = clampRatio(ratio);
  return next === state.ratio ? state : { ...state, ratio: next };
};

export const focus = (state: LayoutState, paneId: PaneId): LayoutState => {
  if (state.focusedPaneId === paneId || !hasPane(state, paneId)) {
    return state;
  }
  return { ...state, focusedPaneId: paneId };
};
