/**
 * What makes a hold, a swipe and a slide from a tool of the bar, in CSS pixels and milliseconds. Tried on the board, in
 * the lines of MANUAL-TESTS.md: they change here only.
 */
export const DOCK_GESTURE = {
  /** How long a still press lasts before it opens the strip: longer than a slow tap. */
  holdMs: 380,
  /** How far a finger that held goes before it means a choice: a held finger is never quite still. */
  holdSlop: 10,
  /** How long the pointer rests on a choice to take it without a slide sideways. */
  restMs: 200,
  /** How far sideways a slide takes a choice, as a share of the button's height. */
  slideShare: 0.4,
  /** How far up a swipe opens the strip. */
  swipe: 25,
} as const;

/** The main button of the mouse, which a finger on the board presses. */
export const DOCK_PRESS_BUTTON = 0;
