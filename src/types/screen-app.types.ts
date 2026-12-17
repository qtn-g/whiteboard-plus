/**
 * What the screen app shows: `idle` nothing shared, a way to share, and the pane's own header; `live` the share in
 * its window; `picking` the same while the browser's picker is open for another source; `ended` the window, greyed,
 * once the browser or macOS stopped the share it showed.
 */
export type ScreenView = 'idle' | 'live' | 'picking' | 'ended';
