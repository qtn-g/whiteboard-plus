import type { AppId } from './app.types';
import type { InkSettings, InkTool } from './ink.types';
import type { InkDockView } from './ink-target.types';
import type { LayoutState, PaneId } from './layout.types';
import type { SplitSide } from './split-pull.types';

/** The pane whose ink the bar drives: its app, and its side once split. */
export interface DockInkContext {
  readonly appId: AppId;
  readonly side: SplitSide | undefined;
}

/** The layout, and the pane whose ink the dock drives, if it says. */
export interface DockInkContextQuery {
  readonly layout: LayoutState;
  readonly paneId: PaneId | undefined;
}

/** A button of the bar, its icon over its name: its class, and what it does, told whether the keyboard pressed it. */
export interface DockButtonOptions {
  readonly className: string;
  readonly icon: string;
  readonly onPress: (event: MouseEvent) => void;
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

/** The tools whose choices open in a strip, a tab over them while they are active. */
export type DockStripTool = Exclude<InkTool, 'select' | 'move'>;

/** What the bar may show above itself, one at a time: a tool's strip, what "Plus" opens, or choices in its place. */
export type DockOverlay = DockStripTool | 'more' | 'background' | 'geometry';

/** Something the bar shows above itself: which one, its classes, and what it holds. */
export interface DockOverlayOptions {
  readonly className: string;
  readonly content: readonly Node[];
  readonly overlay: DockOverlay;
}

/** The rare actions, behind "Plus", or in the bar itself with no ink to draw with. */
export type DockAction = DockBoardAction | DockScreenAction;

/** What acts on what is drawn. */
export type DockBoardAction = 'select' | 'background' | 'geometry' | 'save' | 'clear';

/** What acts on the panes. */
export type DockScreenAction = 'cover' | 'share' | 'split' | 'swap' | 'unsplit' | 'home';

/** Whether an action shows, can do something now, and is on: `pressed` only for those that stay on. */
export interface DockActionState {
  readonly isShown: boolean;
  readonly isDisabled?: boolean;
  readonly isPressed?: boolean;
}

/** What says which actions show. */
export interface DockActionsQuery {
  readonly ink: InkDockView;
  readonly layout: LayoutState;
  readonly isCovered: boolean;
  readonly isSharing: boolean;
}

/** A choice of a strip: its button, what it sets, and its name in the language of the app. */
export interface DockChoice {
  readonly button: HTMLButtonElement;
  readonly change: Partial<InkSettings>;
  readonly name: () => string;
}

/** Where something the bar opens may go across: what it is placed by, its button or the bar, and the room it has. */
export interface DockOverlayRoom {
  readonly anchor: DockSpan;
  readonly room: DockSpan;
  readonly width: number;
}

/** A length across the screen, in CSS pixels. */
export interface DockSpan {
  readonly left: number;
  readonly width: number;
}

/** What keeps a press outside what is open from the app under it. */
export interface OutsidePressOptions {
  readonly isInside: (path: readonly EventTarget[]) => boolean;
  readonly isOpen: () => boolean;
  readonly onOutside: () => void;
  readonly signal: AbortSignal;
}
