import type { InkWidth } from '../types/ink.types';

/** The icon names the shell's own buttons write. */
export const SHELL_ICON = {
  // The pane's chip opens the apps: its arrow says it does.
  changeApp: 'chevron-down',
  close: 'x',
  home: 'house',
  share: 'screen-share',
  split: 'columns-2',
  swap: 'arrow-left-right',
  unsplit: 'maximize-2',
} as const;

/** The size of an icon in the dock, in CSS pixels: as the dock's buttons are, sized for a finger. */
export const DOCK_ICON_SIZE = 28;

/** An icon beside a label in the dock, a little smaller than one alone. */
export const DOCK_LABELLED_ICON_SIZE = 26;

/** An icon in a pane's header. */
export const PANE_ICON_SIZE = 22;

/** The arrow at the end of a pane's chip, a little smaller than its icon. */
export const PANE_CHEVRON_SIZE = 20;

/** The arrow of the dock's colour and width menus: it says they open, and leaves the room to what they show. */
export const DOCK_CHEVRON_SIZE = 18;

/** Each width's dot in the dock, in CSS pixels: the line it draws, drawn bigger to be seen. */
export const DOCK_WIDTH_DOT: Readonly<Record<InkWidth, number>> = {
  medium: 14,
  thick: 22,
  thin: 8,
};

/**
 * A background's picture in the dock's menu, in CSS pixels, and the zoom it shows the pattern at: as big as a finger,
 * a writing row whole in it, the squares and staves as the design draws them.
 */
export const DOCK_BACKGROUND_THUMBNAIL = { height: 72, scale: 0.4, width: 112 } as const;

/** The split view's slots, left to right; a pane past them is kept but not shown. */
export const PANE_SLOTS = ['start', 'end'] as const;

export const PANE_HIDDEN_SLOT = 'hidden';

/** jl-split-view's attribute for where its divider goes back to on a double tap. */
export const SPLIT_POSITION_ATTRIBUTE = 'position';

/** jl-split-view's attribute while its divider is dragged. */
export const SPLIT_DRAGGING_ATTRIBUTE = 'dragging';

/** What a key moves the divider by: a twentieth of the board, from 15 % to 85 % in fourteen presses. */
export const SPLIT_KEY_STEP = 0.05;

/** The keys that move the divider by a step, and which way. Home and End are jl-split-view's own. */
export const SPLIT_KEY_DIRECTION: Readonly<Record<string, number>> = {
  ArrowLeft: -1,
  ArrowRight: 1,
};

/** The keys that move the focus along the dock, as along any toolbar. */
export const DOCK_FOCUS_KEYS = ['ArrowLeft', 'ArrowRight', 'Home', 'End'] as const;

export type DockFocusKey = (typeof DOCK_FOCUS_KEYS)[number];
