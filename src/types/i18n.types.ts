import type { TranslationKey } from '@jadis/core';
import type fr from '../i18n/fr';
import type { i18n } from '../i18n/i18n';

export type TextKey = TranslationKey<typeof fr>;

/** The key of an app's name, as the launcher and the pane bar show it. */
export type AppTitleKey = Extract<TextKey, `apps.${string}.title`>;

/** A language the app speaks: `fr`, the source, or a translation. */
export type AppLocale = typeof i18n.locale;
