import { Bus } from '@jadis/core';

import { LAUNCHER_APP_ID } from '../../shared.constants';
import {
  closePane,
  createInitialLayout,
  focus,
  openApp,
  setRatio,
  showApp,
  split,
  swap,
  unsplit,
} from './layout.rules';

import type { LayoutEvents, LayoutService, LayoutState } from '../../types/layout.types';

/**
 * The layout's one owner: commands change it, and `change` announces each new layout on the bus.
 *
 * The bus calls its listeners in turn, so a listener's own command would reach the listeners after it before the
 * layout they have not heard yet. A change made while one is announced waits for it to end, then the latest layout
 * is announced: every listener hears the layouts in order, and ends on the current one.
 */
export const createLayoutService = (initial: LayoutState): LayoutService => {
  const bus = new Bus<LayoutEvents>();
  let state = initial;
  let isAnnouncing = false;
  let hasPendingChange = false;

  const announce = (): void => {
    isAnnouncing = true;
    hasPendingChange = false;
    try {
      bus.emit('change', state);
    } finally {
      isAnnouncing = false;
    }
    if (!hasPendingChange) {
      return;
    }
    announce();
  };

  const update = (next: LayoutState): void => {
    if (next === state) {
      return;
    }
    state = next;
    if (isAnnouncing) {
      hasPendingChange = true;
      return;
    }
    announce();
  };

  return {
    bus,
    close: (paneId) => update(closePane(state, paneId)),
    current: () => state,
    focus: (paneId) => update(focus(state, paneId)),
    openApp: (appId, paneId = state.focusedPaneId) => update(openApp(state, { appId, paneId })),
    restore: (kept) => update(kept),
    setRatio: (ratio) => update(setRatio(state, ratio)),
    showApp: (appId) => update(showApp(state, appId)),
    split: (appId = LAUNCHER_APP_ID) => update(split(state, appId)),
    swap: () => update(swap(state)),
    unsplit: (keepPaneId) => update(unsplit(state, keepPaneId)),
  };
};

export const layout = createLayoutService(createInitialLayout());
