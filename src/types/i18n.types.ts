import type { TranslationKey } from '@jadis/core';
import type fr from '../i18n/fr';

export type TextKey = TranslationKey<typeof fr>;

/** The key of an app's name, as the launcher and the pane bar show it. */
export type AppTitleKey = Extract<TextKey, `apps.${string}.title`>;
