import { currentPlatform } from '../platform/platform';
import { i18n } from './i18n';

import type { Platform } from '../platform/platform.constants';
import type { PlatformWords } from '../types/platform-words.types';

/**
 * The system's words in the language shown, to fill a text that names the computer: pass them with its key,
 * `i18n.t('apps.whiteboard.saved', platformWords())`.
 */
export const platformWords = (platform: Platform = currentPlatform()): PlatformWords => ({
  browsers: i18n.t(`platform.${platform}.browsers`),
  device: i18n.t(`platform.${platform}.device`),
  fileManager: i18n.t(`platform.${platform}.fileManager`),
  reload: i18n.t(`platform.${platform}.reload`),
  slides: i18n.t(`platform.${platform}.slides`),
});
