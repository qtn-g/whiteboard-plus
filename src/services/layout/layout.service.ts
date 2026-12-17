import { Bus } from '@jadis/core';

import { LAUNCHER_APP_ID } from '../../shared.constants';
import { createInitialLayout, focus, openApp, setRatio, split, swap, unsplit } from './layout.rules';

import type { LayoutEvents, LayoutService, LayoutState } from '../../types/layout.types';

/** The layout's one owner: commands change it, and `change` announces each new layout on the bus. */
export const createLayoutService = (initial: LayoutState): LayoutService => {
  const bus = new Bus<LayoutEvents>();
  let state = initial;

  const update = (next: LayoutState): void => {
    if (next === state) {
      return;
    }
    state = next;
    bus.emit('change', state);
  };

  return {
    bus,
    current: () => state,
    focus: (paneId) => update(focus(state, paneId)),
    openApp: (appId, paneId = state.focusedPaneId) => update(openApp(state, { appId, paneId })),
    setRatio: (ratio) => update(setRatio(state, ratio)),
    split: (appId = LAUNCHER_APP_ID) => update(split(state, appId)),
    swap: () => update(swap(state)),
    unsplit: (keepPaneId) => update(unsplit(state, keepPaneId)),
  };
};

export const layout = createLayoutService(createInitialLayout());
