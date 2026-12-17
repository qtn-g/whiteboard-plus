import type { Bus } from '@jadis/core';
import type { BoardBackground } from '../shared.constants';
import type { InkColor, InkFrameMode, InkSettings } from './ink.types';

/** What the dock asks of the ink it drives. `setSquare` shows the set square, or hides it. */
export type InkCommand =
  'undo' | 'redo' | 'clear' | 'freeze' | 'unfreeze' | 'save' | 'zoomIn' | 'zoomOut' | 'zoomReset' | 'setSquare';

/** What the dock shows of the ink it drives: what undo, redo and clear can do, the frame controls, and the zoom. */
export interface InkTargetState {
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly isEmpty: boolean;
  readonly frame: InkFrameMode;
  /** How much its view is zoomed, 1 at the ink's own size; none for ink that stays on its picture. */
  readonly zoom: number | undefined;
  /** What its page offers beyond the ink, as the whiteboard's does; none for ink over a picture. */
  readonly page?: InkPageState;
  /** Whether it saves its picture and its ink with no frame to freeze, as a worksheet's page does. */
  readonly canSave?: boolean;
}

/** What a whiteboard's page shows the dock: its background, and whether its set square lies on it. */
export interface InkPageState {
  readonly background: BoardBackground;
  readonly hasSetSquare: boolean;
}

/** Ink the dock can drive: the whiteboard's own surface, or the ink layer over an app. */
export interface InkTarget {
  inkState(): InkTargetState;
  /** The tool, colour and width its next stroke takes. */
  useInkSettings(settings: InkSettings): void;
  runInk(command: InkCommand): void;
  /** Shows its page on another background: only ink whose state has a page takes one. */
  useBackground?(background: BoardBackground): void;
}

/** What the dock draws: the tool, colour and width chosen, and the focused pane's ink, when it has some. */
export interface InkDockView {
  readonly settings: InkSettings;
  /** The colours used before the one chosen, the last first, that the dock shows beside its colour menu. */
  readonly recentColors: readonly InkColor[];
  readonly target: InkTargetState | undefined;
}

// A type, not an interface: a Bus's schema needs the index signature only type literals have.
export type InkTargetEvents = {
  change: InkDockView;
};

export interface InkTargetDependencies {
  /** The settings chosen at the last lesson, read once the settings are loaded. */
  readonly kept: () => InkSettings | undefined;
  /** Keeps the settings chosen for the next lesson. */
  readonly keep: (settings: InkSettings) => void;
  /** The colours used last at the last lesson. */
  readonly keptRecentColors: () => readonly InkColor[] | undefined;
  /** Keeps the colours used last for the next lesson. */
  readonly keepRecentColors: (colors: readonly InkColor[]) => void;
}

/** A colour given up for another: it goes first among the recent ones. */
export interface ColorChange {
  readonly recent: readonly InkColor[];
  readonly from: InkColor;
  readonly to: InkColor;
}

/** An ink the dock may drive, until its signal aborts. */
export interface AttachedInk {
  readonly target: InkTarget;
  readonly signal: AbortSignal;
}

/**
 * The ink the dock drives: the one last attached, as its pane gained the focus, among those still attached. A pane
 * with no ink takes nothing away, and an ink that goes gives the dock back to the one attached before it.
 */
export interface InkTargetService {
  readonly bus: Bus<InkTargetEvents>;
  current(): InkDockView;
  /** Chooses a tool, a colour or a width, for the ink driven now and every ink driven after. */
  choose(change: Partial<InkSettings>): void;
  /** Runs a command on the ink driven, if there is one. */
  run(command: InkCommand): void;
  /** Shows the page of the ink driven on another background, if it has a page. */
  chooseBackground(background: BoardBackground): void;
  /** Makes this ink the one the dock drives, until the signal aborts or another ink is attached. */
  attach(target: InkTarget, signal: AbortSignal): void;
  /** Offers this ink behind the others, until the signal aborts: the dock drives it once no other is attached. */
  offer(target: InkTarget, signal: AbortSignal): void;
  /** Says an ink's state changed: the dock shows it again if it is the one attached. */
  refresh(target: InkTarget): void;
}
