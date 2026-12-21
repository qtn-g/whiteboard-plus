import type { AppLocale } from '../../types/i18n.types';

export const LAUNCHER_ICON = 'layout-grid';

/** The app's icon, in its grey square on the tile. */
export const LAUNCHER_TILE_ICON_SIZE = 32;

/** The language's menu, on the apps: the way home leads to it. */
export const LAUNCHER_LANGUAGE_ICON = 'languages';

/** Each language by its own name: a teacher finds theirs whatever the language shown. */
export const LOCALE_NAME: Readonly<Record<AppLocale, string>> = {
  de: 'Deutsch',
  fr: 'Français',
};

/** The backup band's buttons: the board's work saved to a file, and brought back from one. */
export const LAUNCHER_BACKUP_ICON = {
  restore: 'archive-restore',
  save: 'hard-drive-download',
} as const;
