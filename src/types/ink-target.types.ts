import type { Bus } from '@jadis/core';
import type { InstrumentName } from '../ink/instruments.constants';
import type { BoardBackground } from '../shared.constants';
import type { InkColor, InkFrameMode, InkSettings } from './ink.types';
import type { PaneId } from './layout.types';

/** What the dock asks of the ink it drives. An instrument's name shows it, or hides it. */
export type InkCommand =
  'undo' | 'redo' | 'clear' | 'freeze' | 'unfreeze' | 'save' | 'zoomIn' | 'zoomOut' | 'zoomReset' | InstrumentName;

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
  /**
   * Whether it saves with no frame to freeze, as a worksheet and a whiteboard do: `ready`, or `empty` while there is
   * nothing to save, as a board with no stroke. None: no "Save" of its own.
   */
  readonly save?: InkSaveState;
}

/** What "Save" can do for ink with no frame: save now, or nothing yet. */
export type InkSaveState = 'ready' | 'empty';

/** What a whiteboard's page shows the dock: its background, and the instruments that lie on it. */
export interface InkPageState {
  readonly background: BoardBackground;
  readonly instruments: readonly InstrumentName[];
}

/** Ink the dock can drive: the whiteboard's own surface, or the ink layer over an app. */
export interface InkTarget {
  inkState(): InkTargetState;
  /** The tool, colour and width its next stroke takes. */
  useInkSettings(settings: InkSettings): void;
  /** A colour tapped in the dock, as a choice: what it has selected takes it. */
  recolorInk(color: InkColor): void;
  /** The dock drives another ink: it lets go of what it has selected. */
  releaseInk(): void;
  runInk(command: InkCommand): void;
  /** Shows its page on another background: only ink whose state has a page takes one. */
  useBackground?(background: BoardBackground): void;
}

/**
 * What the dock draws: the tool, colour and width chosen, and the ink it drives, when there is some, with the pane it
 * is in: not always the focused one, as a tap on a pane with no ink leaves the dock on the other's.
 */
export interface InkDockView {
  readonly settings: InkSettings;
  readonly target: InkTargetState | undefined;
  readonly paneId: PaneId | undefined;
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
}

/** How an ink is given to the dock: until its signal aborts, and from which pane, for the dock to name it. */
export interface InkAttachOptions {
  readonly signal: AbortSignal;
  readonly paneId?: PaneId;
}

/** An ink the dock may drive, until its signal aborts. */
export interface AttachedInk {
  readonly target: InkTarget;
  readonly signal: AbortSignal;
  readonly paneId: PaneId | undefined;
}

/**
 * The ink the dock drives: the one last attached, as its pane gained the focus, among those still attached. A pane
 * with no ink takes nothing away, and an ink that goes gives the dock back to the one attached before it.
 */
export interface InkTargetService {
  readonly bus: Bus<InkTargetEvents>;
  current(): InkDockView;
  /**
   * Chooses a tool, a colour or a width, for the ink driven now and every ink driven after. A colour, even the one
   * chosen already, also recolours what the ink driven has selected.
   */
  choose(change: Partial<InkSettings>): void;
  /** Runs a command on the ink driven, if there is one. */
  run(command: InkCommand): void;
  /** Shows the page of the ink driven on another background, if it has a page. */
  chooseBackground(background: BoardBackground): void;
  /** Makes this ink the one the dock drives, until the signal aborts or another ink is attached. */
  attach(target: InkTarget, options: InkAttachOptions): void;
  /** Offers this ink behind the others, until the signal aborts: the dock drives it once no other is attached. */
  offer(target: InkTarget, options: InkAttachOptions): void;
  /** Says an ink's state changed: the dock shows it again if it is the one attached. */
  refresh(target: InkTarget): void;
}
