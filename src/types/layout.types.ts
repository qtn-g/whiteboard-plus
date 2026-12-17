import type { Bus } from '@jadis/core';
import type { AppId } from './app.types';

export type PaneId = string;

export type LayoutMode = 'single' | 'split';

export interface Pane {
  readonly id: PaneId;
  readonly appId: AppId;
}

/**
 * The whole layout. `single` holds one pane, `split` two or more; the shell shows two at most, left to right in the
 * order of `panes`. `ratio` is the first pane's share of the width, from 0 to 1.
 */
export interface LayoutState {
  readonly mode: LayoutMode;
  readonly panes: readonly Pane[];
  readonly ratio: number;
  readonly focusedPaneId: PaneId;
}

export interface OpenAppRequest {
  readonly appId: AppId;
  readonly paneId: PaneId;
}

// A type, not an interface: a Bus's schema needs the index signature only type literals have.
export type LayoutEvents = {
  change: LayoutState;
};

/** What the rest of the app may ask of the layout. Each command is idempotent. */
export interface LayoutCommands {
  /** Shows an app in a pane, the focused one by default, and focuses that pane. */
  openApp(appId: AppId, paneId?: PaneId): void;
  /**
   * Shows an app beside the one in use, and focuses it: the pane that shows it already, else a pane that shows the
   * launcher, else in single mode a new pane on the left, in split mode the pane not focused.
   */
  showApp(appId: AppId): void;
  /** In single mode, adds a pane on the right showing an app, the launcher by default, and focuses it. */
  split(appId?: AppId): void;
  /** In split mode, keeps one pane and closes the others. */
  unsplit(keepPaneId: PaneId): void;
  /** Takes a pane off the board: split, the other pane takes the whole board; alone, it shows the launcher. */
  close(paneId: PaneId): void;
  /** In split mode, swaps the left and right panes. */
  swap(): void;
  /** Sets the first pane's share of the width, kept within bounds. */
  setRatio(ratio: number): void;
  focus(paneId: PaneId): void;
}

export interface LayoutService extends LayoutCommands {
  readonly bus: Bus<LayoutEvents>;
  current(): LayoutState;
  /** Puts back the layout of an earlier visit, at start: apps never call it. */
  restore(kept: LayoutState): void;
}
