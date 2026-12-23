/** What a pointer that goes down outside goes on with, until the next one goes down: none of it reaches the app. */
export const OUTSIDE_PRESS_EVENTS = [
  'pointermove',
  'pointerup',
  'pointercancel',
  'mousedown',
  'mousemove',
  'mouseup',
  'touchstart',
  'touchmove',
  'touchend',
  'dblclick',
  'contextmenu',
] as const;
