/** How many CSS pixels a wheel's step is, by its `deltaMode`: pixels, lines, pages. */
export const TOUCH_GESTURE_WHEEL_UNIT: readonly number[] = [1, 16, 800];

/** How much a wheel's pixel zooms: a trackpad's pinch sends a few at a time, a mouse's notch about a hundred. */
export const TOUCH_GESTURE_WHEEL_ZOOM_RATE = 0.01;

/** The most one wheel event zooms by, in pixels: a mouse's notch zooms by a step, not by half the board. */
export const TOUCH_GESTURE_WHEEL_ZOOM_MAX_DELTA = 25;

/** The main button: a finger, a pen, or a mouse's left button. The others draw nothing. */
export const TOUCH_GESTURE_MAIN_BUTTON = 0;

/** Safari's pinch events on a trackpad: no other browser sends them. */
export const TOUCH_GESTURE_SAFARI_PINCH = {
  change: 'gesturechange',
  end: 'gestureend',
  start: 'gesturestart',
} as const;
