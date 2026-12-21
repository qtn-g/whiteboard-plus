import type { AppId, AppManifest } from './app.types';
import type { LayoutState, PaneId } from './layout.types';
import type { SplitSide } from './split-pull.types';

/** What names the dock's ink zone: the app it draws in, and the side of its pane once split. */
export interface DockInkContext {
  readonly appId: AppId;
  readonly side: SplitSide | undefined;
}

/** What the ink zone's chip says: the app's name, and the side of its pane once split. */
export interface DockContextText {
  readonly app: AppManifest;
  readonly side: SplitSide | undefined;
}

/** The layout, and the pane whose ink the dock drives, if it says. */
export interface DockInkContextQuery {
  readonly layout: LayoutState;
  readonly paneId: PaneId | undefined;
}

/** A button of the dock: its class, the icon it shows, and what it does. Its name is written with the others. */
export interface DockButtonOptions {
  readonly className: string;
  readonly icon: string;
  readonly onPress: () => void;
}

/** Where the focus is along the dock's buttons that take it, and how many there are. */
export interface DockFocus {
  readonly index: number;
  readonly count: number;
}

/** A key pressed on one of the dock's buttons. */
export interface DockFocusMove extends DockFocus {
  readonly key: string;
}

/** The dock's menus of the ink's settings, each closed once one is chosen in it. */
export type DockPicker = 'color' | 'width' | 'eraser';
