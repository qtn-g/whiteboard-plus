export const WHITEBOARD_APP_ID = 'whiteboard';

export const WHITEBOARD_ICON = 'pen';

/** The grid's dots no closer than half their spacing at 100 %: zoomed far out, every other dot shows, and so on. */
export const WHITEBOARD_GRID_MIN_SCALE = 0.5;

/** How much the grid's spacing grows each time dots are left out. */
export const WHITEBOARD_GRID_SKIP = 2;

/** The icon names the boards' controls write. */
export const BOARD_ICON = {
  create: 'plus',
  empty: 'folder-open',
  list: 'folder',
  remove: 'trash-2',
} as const;
