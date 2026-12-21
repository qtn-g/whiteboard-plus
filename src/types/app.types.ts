import type { BoardStore } from './boards.types';
import type { AppDescriptionKey, AppTitleKey } from './i18n.types';
import type { InkTarget } from './ink-target.types';
import type { LayoutCommands, PaneId } from './layout.types';
import type { ScreenShareService } from './screen-share.types';
import type { WorksheetStore } from './worksheets.types';

export type AppId = string;

/** An action of an app's own in its pane's header, such as the whiteboard's list of boards. */
export interface PaneAction {
  readonly icon: string;
  readonly label: string;
  /** What it does, as its tooltip, where its label alone does not say: the icon alone shows on a narrow pane. */
  readonly hint?: string;
  readonly run: () => void;
}

/** What an app shows in its pane's header, beside its name. The app gives it whole, each time it changes. */
export interface PaneHeading {
  /** What the app shows, under its name: the whiteboard's board. Empty: nothing. */
  readonly subject: string;
  /** A short state before the action: where the board is kept. Empty: nothing. */
  readonly status: string;
  /**
   * Whether the app draws its own bar in place of this header, as the shared screen's window does: the header then
   * does not show, and the app's bar holds what it needs, its way to close included.
   */
  readonly drawsOwnBar: boolean;
  readonly action: PaneAction | undefined;
}

/** What an app gets from the shell: it knows nothing else of panes, the layout or the dock. */
export interface AppContext {
  readonly paneId: PaneId;
  readonly layout: LayoutCommands;
  readonly screenShare: ScreenShareService;
  readonly boards: BoardStore;
  readonly worksheets: WorksheetStore;
  /** Shows what the app says in its pane's header. */
  readonly showHeading: (heading: PaneHeading) => void;
  /**
   * Gives the dock the app's ink to drive while its pane is focused, or takes it back: for ink that comes and goes,
   * such as the shared screen's while it draws. An app that is ink itself, as the whiteboard is, needs not.
   */
  readonly offerInk: (target: InkTarget | undefined) => void;
}

export interface AppManifest {
  readonly id: AppId;
  readonly titleKey: AppTitleKey;
  /** What the app is for, in one short line under its name on the launcher. */
  readonly descriptionKey: AppDescriptionKey;
  /** An icon's name, registered with all the others by `registerAppIcons`. */
  readonly icon: string;
  create(context: AppContext): HTMLElement;
}

export type AppLookupError = 'unknown-app';
