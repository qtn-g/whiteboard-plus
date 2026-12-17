import type { ScreenCaptureOptions } from '../../types/screen-share.types';

/**
 * No sound, and Whiteboard+'s own tab left out of the picker. Chromium reads these; Safari ignores what it does not
 * know.
 */
export const SCREEN_CAPTURE_OPTIONS = {
  audio: false,
  selfBrowserSurface: 'exclude',
  surfaceSwitching: 'include',
} as const satisfies ScreenCaptureOptions;

/** The picker opens on windows: sharing the whole screen of a mirrored board shows Whiteboard+ inside itself. */
export const PREFERRED_DISPLAY_SURFACE = 'window';

/** The errors of a refused capture: by the user, or by macOS when the browser may not record the screen. */
export const BLOCKED_ERROR_NAMES: readonly string[] = ['NotAllowedError', 'NotFoundError'];
