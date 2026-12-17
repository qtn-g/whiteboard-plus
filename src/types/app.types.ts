import type { BoardStore } from './boards.types';
import type { AppTitleKey } from './i18n.types';
import type { LayoutCommands, PaneId } from './layout.types';
import type { ScreenShareService } from './screen-share.types';

export type AppId = string;

/** An action of an app's own in its pane's header, such as the whiteboard's list of boards. */
export interface PaneAction {
  readonly icon: string;
  readonly label: string;
  readonly run: () => void;
}

/** What an app shows in its pane's header, beside its name. The app gives it whole, each time it changes. */
export interface PaneHeading {
  /** What the app shows, under its name: the whiteboard's board. Empty: nothing. */
  readonly subject: string;
  /** A short state before the action: where the board is kept. Empty: nothing. */
  readonly status: string;
  /** Whether what it shows is live, such as the shared screen: a red dot says so. */
  readonly isLive: boolean;
  readonly action: PaneAction | undefined;
}

/** What an app gets from the shell: it knows nothing else of panes, the layout or the dock. */
export interface AppContext {
  readonly paneId: PaneId;
  readonly layout: LayoutCommands;
  readonly screenShare: ScreenShareService;
  readonly boards: BoardStore;
  /** Shows what the app says in its pane's header. */
  readonly showHeading: (heading: PaneHeading) => void;
}

export interface AppManifest {
  readonly id: AppId;
  /** Whether its pane offers "Draw": an ink layer over the app. Not over the launcher, nor over a whiteboard. */
  readonly canAnnotate: boolean;
  readonly titleKey: AppTitleKey;
  /** An icon's name, registered with all the others by `registerAppIcons`. */
  readonly icon: string;
  create(context: AppContext): HTMLElement;
}

export type AppLookupError = 'unknown-app';
