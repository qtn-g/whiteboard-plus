import type { BoardStore } from './boards.types';
import type { AppTitleKey } from './i18n.types';
import type { LayoutCommands, PaneId } from './layout.types';
import type { ScreenShareService } from './screen-share.types';

export type AppId = string;

/** What an app gets from the shell: it knows nothing else of panes, the layout or the toolbar. */
export interface AppContext {
  readonly paneId: PaneId;
  readonly layout: LayoutCommands;
  readonly screenShare: ScreenShareService;
  readonly boards: BoardStore;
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
