import { PLATFORM_MARKERS } from './platform.constants';

import type { Platform } from './platform.constants';

/** The system a user agent names: the Mac, Windows, or another, which gets plain words. */
export const platformOf = (userAgent: string): Platform =>
  PLATFORM_MARKERS.find(([, marker]) => userAgent.includes(marker))?.[0] ?? 'other';

/** The system this browser runs on. */
export const currentPlatform = (): Platform => platformOf(navigator.userAgent);
