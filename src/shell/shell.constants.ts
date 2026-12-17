import type { AppLocale } from '../types/i18n.types';

/** The icon names the shell's own buttons write. */
export const SHELL_ICON = {
  changeApp: 'layout-grid',
  close: 'x',
  draw: 'pencil',
  share: 'screen-share',
  split: 'columns-2',
  stopShare: 'screen-share-off',
  swap: 'arrow-left-right',
  unsplit: 'maximize-2',
} as const;

export const PANE_TITLE_ICON_SIZE = 28;

/** The split view's slots, left to right; a pane past them is kept but not shown. */
export const PANE_SLOTS = ['start', 'end'] as const;

export const PANE_HIDDEN_SLOT = 'hidden';

/** How close the ratio must be to a preset for its button to show as chosen. */
export const PRESET_TOLERANCE = 0.01;

/** jl-split-view's attribute for where its divider goes back to on a double tap. */
export const SPLIT_POSITION_ATTRIBUTE = 'position';

/** Each language by its own short name: a teacher finds theirs whatever the language shown. */
export const LOCALE_LABEL: Readonly<Record<AppLocale, string>> = {
  de: 'DE',
  fr: 'FR',
};
