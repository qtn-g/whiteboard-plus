import { PANE_SLOTS } from './shell.constants';

import type { DockInkContext, DockInkContextQuery } from '../types/dock.types';

/**
 * The pane whose ink the dock drives, as the dock names it: its app, and its side once split. The focused pane's,
 * for ink given with no pane; undefined while the layout has no such pane.
 */
export const inkContextOf = ({ layout, paneId }: DockInkContextQuery): DockInkContext | undefined => {
  const index = layout.panes.findIndex((pane) => pane.id === (paneId ?? layout.focusedPaneId));
  const pane = layout.panes[index];
  if (!pane) {
    return undefined;
  }
  return { appId: pane.appId, side: layout.mode === 'split' ? PANE_SLOTS[index] : undefined };
};
