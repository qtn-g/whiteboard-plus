export const WHITEBOARD_APP_ID = 'whiteboard';

export const WHITEBOARD_ICON = 'presentation';

/** The lucide icons of the boards' controls, each registered by the module that writes it. */
export const BOARD_ICON = {
  create: 'plus',
  empty: 'folder-open',
  list: 'layout-grid',
  remove: 'trash-2',
};

/** How long a board waits after the last stroke before it is written: a stroke drawn fast is written once. */
export const BOARD_SAVE_DELAY = 400;
