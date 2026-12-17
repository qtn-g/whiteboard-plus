import type { TextKey } from './i18n.types';

/** What a placeholder app says until the real app replaces it. */
export interface PlaceholderContent {
  readonly icon: string;
  readonly headingKey: TextKey;
  readonly textKey: TextKey;
}
