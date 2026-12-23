import { INK_ICON } from '../ink/ink.constants';
import { PANE_COVER_ICON } from './pane-cover.constants';
import { SHELL_ICON } from './shell.constants';

import type { DockAction, DockBoardAction, DockScreenAction } from '../types/dock.types';

/** The actions on what is drawn, in order. */
export const DOCK_BOARD_ACTIONS: readonly DockBoardAction[] = ['select', 'background', 'geometry', 'save', 'clear'];

/** The actions on the panes, in order: "swap" and "unsplit" take the place of "split" once split. */
export const DOCK_SCREEN_ACTIONS: readonly DockScreenAction[] = ['cover', 'share', 'split', 'swap', 'unsplit', 'home'];

export const DOCK_ACTION_ICON: Readonly<Record<DockAction, string>> = {
  background: INK_ICON.background,
  clear: INK_ICON.clear,
  cover: PANE_COVER_ICON.cover,
  geometry: INK_ICON.geometry,
  home: SHELL_ICON.home,
  save: INK_ICON.save,
  select: INK_ICON.select,
  share: SHELL_ICON.share,
  split: SHELL_ICON.split,
  swap: SHELL_ICON.swap,
  unsplit: SHELL_ICON.unsplit,
};

/** Each action's name, among the app's texts. */
export const DOCK_ACTION_NAME = {
  background: 'dock.background',
  clear: 'ink.clear',
  cover: 'dock.cover',
  geometry: 'dock.geometry',
  home: 'dock.home',
  save: 'ink.save',
  select: 'ink.tools.select',
  share: 'dock.share',
  split: 'dock.split',
  swap: 'dock.swap',
  unsplit: 'dock.unsplit',
} as const satisfies Readonly<Record<DockAction, string>>;
