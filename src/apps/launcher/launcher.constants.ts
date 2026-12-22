import type { AppLocale } from '../../types/i18n.types';

export const LAUNCHER_ICON = 'layout-grid';

/** The app's icon, in its grey square on the tile. */
export const LAUNCHER_TILE_ICON_SIZE = 32;

/** The settings' menu, at the top right of the apps: a cog. */
export const SETTINGS_ICON = 'settings';

export const SETTINGS_ICON_SIZE = 26;

/** Each language by its own name: a teacher finds theirs whatever the language shown. */
export const LOCALE_NAME: Readonly<Record<AppLocale, string>> = {
  de: 'Deutsch',
  fr: 'Français',
};

/** The backup's buttons: the board's work saved to a file, and brought back from one. */
export const LAUNCHER_BACKUP_ICON = {
  restore: 'archive-restore',
  save: 'hard-drive-download',
} as const;
