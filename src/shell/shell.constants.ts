import type { DockStripTool } from '../types/dock.types';
import type { InkWidth } from '../types/ink.types';
import type { SplitSide } from '../types/split-pull.types';

/** The icon names the shell's own buttons write. */
export const SHELL_ICON = {
  close: 'x',
  home: 'house',
  more: 'ellipsis',
  share: 'screen-share',
  split: 'columns-2',
  swap: 'arrow-left-right',
  unsplit: 'maximize-2',
} as const;

/** The side of the pane whose ink the dock drives, before its app's name, once split. */
export const DOCK_SIDE_ICON: Readonly<Record<SplitSide, string>> = {
  end: 'panel-right',
  start: 'panel-left',
};

/** An icon in the bar and in what "Plus" opens, in CSS pixels, over its name: read from the back of the room. */
export const DOCK_ICON_SIZE = 34;

/** An icon in a pane's header. */
export const PANE_ICON_SIZE = 22;

/** The icons of the label over the bar that says, once split, which pane the tools draw in. */
export const DOCK_LABEL_ICON_SIZE = 22;

/** The arrow of the tab over the active tool: it says the choices open upwards. */
export const DOCK_TAB_ARROW_SIZE = 20;

/** A colour's dot in the tab over the active tool, in CSS pixels: the current one stands out. */
export const DOCK_TAB_DOT = { current: 22, other: 13 } as const;

/** How far over the bar what it opens shows, in CSS pixels. */
export const DOCK_OVERLAY_GAP = 12;

/** An instrument's picture in the choices of "Géométrie": read from the back of the room. */
export const DOCK_INSTRUMENT_ICON_SIZE = 36;

/**
 * Each width's line in the dock, its thickness in CSS pixels: about the pen's own, the thin one a little thicker
 * to be seen from the back of the room. A line, not a dot: it does not read as a second colour beside the colour's.
 */
export const DOCK_WIDTH_LINE: Readonly<Record<InkWidth, number>> = {
  medium: 7,
  thick: 12,
  thin: 3,
};

/**
 * A background's picture among the choices of "Fond", in CSS pixels, and the zoom it shows the pattern at: as big as a finger,
 * a writing row whole in it, the squares and staves as the design draws them.
 */
export const DOCK_BACKGROUND_THUMBNAIL = { height: 72, scale: 0.4, width: 112 } as const;

/**
 * The CSS custom properties that say what floats over an app, measured in CSS pixels: how tall the dock is, and where
 * the pane's header ends. An app that goes under them reads them in its styles.
 */
export const SHELL_COVER_PROPERTY = {
  dockHeight: '--wb-dock-height',
  headerBottom: '--wb-header-bottom',
} as const;

/** The split view's slots, left to right; a pane past them is kept but not shown. */
export const PANE_SLOTS = ['start', 'end'] as const;

export const PANE_HIDDEN_SLOT = 'hidden';

/** jl-split-view's attribute for where its divider goes back to on a double tap. */
export const SPLIT_POSITION_ATTRIBUTE = 'position';

/** jl-split-view's part for its divider: the shell styles it, and knows a finger is on it by it. */
export const SPLIT_DIVIDER_PART = 'divider';

/** jl-split-view's attribute while its divider is dragged. */
export const SPLIT_DRAGGING_ATTRIBUTE = 'dragging';

/**
 * The divider pulled past its limit, towards an edge, in percent of the board: it follows the finger with a resistance,
 * then snaps to the edge once the finger is `snapIn` past the limit, and lets go of it under `snapOut`, so that it
 * does not flicker on the line. Let go while snapped, the pane on that side closes.
 */
export const SPLIT_PULL = {
  resistance: 0.35,
  snapIn: 7,
  snapOut: 4,
} as const;

/** The attributes the shell sets on jl-split-view while its divider is pulled past a limit, for its styles. */
export const SPLIT_PULL_ATTRIBUTE = {
  side: 'data-pull',
  snapped: 'data-snapped',
} as const;

/** Which way along the board the divider goes when pulled towards a side. */
export const SPLIT_SIDE_DIRECTION: Readonly<Record<SplitSide, number>> = {
  end: 1,
  start: -1,
};

/** What a key moves the divider by: a twentieth of the board, from 15 % to 85 % in fourteen presses. */
export const SPLIT_KEY_STEP = 0.05;

/** The keys that move the divider by a step, and which way. Home and End are jl-split-view's own. */
export const SPLIT_KEY_DIRECTION: Readonly<Record<string, number>> = {
  ArrowLeft: -1,
  ArrowRight: 1,
};

/** The tools whose choices open in a strip. */
export const DOCK_STRIP_TOOLS: readonly DockStripTool[] = ['pen', 'highlighter', 'eraser'];

/** The tools with a colour of their own. */
export const DOCK_INKED_TOOLS = ['pen', 'highlighter'] as const;

/** The key that closes what the bar opens. */
export const DOCK_ESCAPE_KEY = 'Escape';

/** The keys that move the focus along the bar, and along what it opens, as along any toolbar. */
export const DOCK_FOCUS_KEYS = ['ArrowLeft', 'ArrowRight', 'Home', 'End'] as const;

export type DockFocusKey = (typeof DOCK_FOCUS_KEYS)[number];

/** Along the choices the bar opens, which may take several rows, up and down go back and on too. */
export const DOCK_OVERLAY_KEYS: Readonly<Record<string, DockFocusKey>> = {
  ArrowDown: 'ArrowRight',
  ArrowUp: 'ArrowLeft',
};
