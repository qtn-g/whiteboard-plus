import type { TextKey } from '../../types/i18n.types';

export const SCREEN_APP_ID = 'screen';

export const SCREEN_ICON = 'screen-share';

/** The icon names the share window's bar writes. */
export const SCREEN_BAR_ICON = {
  changeSource: 'refresh-cw',
  draw: 'pencil',
  stop: 'square',
} as const;

/** An icon in the share window's bar, as in a pane's header. */
export const SCREEN_BAR_ICON_SIZE = 22;

/** What the browser may say was shared, in `getSettings().displaySurface`. */
export const SCREEN_SURFACES = ['window', 'monitor', 'browser'] as const;

export type ScreenSurface = (typeof SCREEN_SURFACES)[number];

/** A source named by its kind, when the browser gives no name: the picker opens on windows, so a window. */
export const SCREEN_DEFAULT_SURFACE: ScreenSurface = 'window';

export const SCREEN_SURFACE_TEXT: Readonly<Record<ScreenSurface, TextKey>> = {
  browser: 'apps.screen.surface.browser',
  monitor: 'apps.screen.surface.monitor',
  window: 'apps.screen.surface.window',
};

/**
 * A track label that names no source, only the browser's id for it: Chrome's "window:1234:0", "screen:0:0" and
 * "web-contents-media-stream://…". Safari and Firefox give the window's title, or nothing.
 */
export const SCREEN_TECHNICAL_LABEL = /^(?:screen|window|tab|web-contents-media-stream):/u;
