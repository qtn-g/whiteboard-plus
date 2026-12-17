/** The first pane's share of the width: where a split starts, and how far the divider may go. */
export const LAYOUT_RATIO = {
  default: 0.5,
  max: 0.85,
  min: 0.15,
} as const;

export const LAYOUT_PANE_ID_PREFIX = 'pane-';

export const LAYOUT_FIRST_PANE_ID = `${LAYOUT_PANE_ID_PREFIX}1`;
