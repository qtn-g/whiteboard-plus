import { vi } from 'vitest';

import type { Platform } from '../../../src/platform/platform.constants';

/** A browser's user agent on each system, as Chrome writes it today. */
export const USER_AGENT: Readonly<Record<Platform, string>> = {
  mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36',
  other: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36',
  windows:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36',
};

/** Runs the page as the browser of a system: the texts that name the computer follow it. */
export const browseOn = (platform: Platform): void => {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(USER_AGENT[platform]);
};
