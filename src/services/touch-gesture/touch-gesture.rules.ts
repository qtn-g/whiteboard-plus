import {
  TOUCH_GESTURE_WHEEL_UNIT,
  TOUCH_GESTURE_WHEEL_ZOOM_MAX_DELTA,
  TOUCH_GESTURE_WHEEL_ZOOM_RATE,
} from './touch-gesture.constants';

import type { GesturePoint, PointerPair, ScaleGesture, ViewChange, WheelInput } from '../../types/touch-gesture.types';

// Pure rules: what fingers, wheels and trackpads do to the view.

const NO_PAN: GesturePoint = [0, 0];

const middle = ([a, b]: PointerPair): GesturePoint => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

const spread = ([a, b]: PointerPair): number => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Two fingers moved: the view follows their middle, and grows as they spread apart. */
export const pinchChange = ({ from, to }: { readonly from: PointerPair; readonly to: PointerPair }): ViewChange => {
  const [before, after] = [middle(from), middle(to)];
  const [spreadBefore, spreadAfter] = [spread(from), spread(to)];
  return {
    center: after,
    pan: [after[0] - before[0], after[1] - before[1]],
    zoom: spreadBefore > 0 && spreadAfter > 0 ? spreadAfter / spreadBefore : 1,
  };
};

const pixelsOf = (wheel: WheelInput): GesturePoint => {
  const unit = TOUCH_GESTURE_WHEEL_UNIT[wheel.deltaMode] ?? 1;
  return [wheel.deltaX * unit, wheel.deltaY * unit];
};

/**
 * A wheel slides the view, as it scrolls a page: the content goes up when the wheel goes down. With Ctrl, which is how
 * browsers send a trackpad's pinch, it zooms around the pointer instead: in as the fingers spread.
 */
export const wheelChange = (wheel: WheelInput): ViewChange => {
  const [dx, dy] = pixelsOf(wheel);
  if (!wheel.ctrlKey) {
    return { center: wheel.point, pan: [-dx, -dy], zoom: 1 };
  }
  const limited = Math.min(TOUCH_GESTURE_WHEEL_ZOOM_MAX_DELTA, Math.max(-TOUCH_GESTURE_WHEEL_ZOOM_MAX_DELTA, dy));
  return { center: wheel.point, pan: NO_PAN, zoom: Math.exp(-limited * TOUCH_GESTURE_WHEEL_ZOOM_RATE) };
};

/** Safari's pinch says how much it scaled since it began: the view grows by what it scaled since the last event. */
export const scaleChange = ({
  center,
  from,
  to,
}: {
  readonly center: GesturePoint;
  readonly from: number;
  readonly to: number;
}): ViewChange => ({
  center,
  pan: NO_PAN,
  zoom: from > 0 && to > 0 ? to / from : 1,
});

/** Whether an event is Safari's pinch: it says how much it scaled, and where. */
export const isScaleGesture = (event: Event): event is Event & ScaleGesture =>
  'scale' in event &&
  typeof event.scale === 'number' &&
  'clientX' in event &&
  typeof event.clientX === 'number' &&
  'clientY' in event &&
  typeof event.clientY === 'number';
