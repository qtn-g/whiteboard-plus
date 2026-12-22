import { TOUCH_GESTURE_MAIN_BUTTON, TOUCH_GESTURE_SAFARI_PINCH } from './touch-gesture.constants';
import { isScaleGesture, pinchChange, scaleChange, wheelChange } from './touch-gesture.rules';

import type {
  GestureMode,
  GestureOptions,
  GesturePoint,
  PointerPair,
  ViewChange,
} from '../../types/touch-gesture.types';

const IDLE: GestureMode = { kind: 'idle' };

const VIEW: GestureMode = { kind: 'view' };

const SETTLING: GestureMode = { kind: 'settling' };

/**
 * Follows the gestures on an element and says what they mean, whatever sends them: one finger, a pen or the board's
 * one pointer draws; a second finger turns the stroke into a pinch, which slides and zooms the view; a mouse's wheel
 * slides it, and a trackpad's pinch (Ctrl and the wheel in Chrome, Safari's own events) zooms it. No button to press
 * first: the gesture says it. Every listener goes when the signal aborts.
 */
export const followGestures = (element: HTMLElement, { handlers, signal }: GestureOptions): void => {
  // The fingers down, by pointer, where they are now: a pinch compares two of them from one move to the next.
  const pointers = new Map<number, GesturePoint>();
  const state: { mode: GestureMode; safariScale: number } = { mode: IDLE, safariScale: 1 };

  const pointOf = (event: { readonly clientX: number; readonly clientY: number }): GesturePoint => {
    const rect = element.getBoundingClientRect();
    return [event.clientX - rect.left, event.clientY - rect.top];
  };

  const firstPair = (): PointerPair | undefined => {
    const [first, second] = pointers.values();
    return first && second ? [first, second] : undefined;
  };

  /** A stroke under way keeps the view it began in. */
  const changeView = (change: ViewChange): void => {
    if (state.mode.kind === 'stroke') {
      return;
    }
    handlers.view(change);
  };

  const down = (event: PointerEvent): void => {
    if (event.button !== TOUCH_GESTURE_MAIN_BUTTON) {
      return;
    }
    // A gesture selects no text and starts no drag on its way.
    event.preventDefault();
    pointers.set(event.pointerId, pointOf(event));
    element.setPointerCapture?.(event.pointerId);
    if (pointers.size >= 2) {
      if (state.mode.kind === 'stroke') {
        handlers.strokeCancel();
      }
      state.mode = VIEW;
      return;
    }
    if (state.mode.kind !== 'idle') {
      return;
    }
    state.mode = { kind: 'stroke', pointerId: event.pointerId };
    handlers.strokeStart(event);
  };

  const isStrokeOf = (event: PointerEvent): boolean =>
    state.mode.kind === 'stroke' && state.mode.pointerId === event.pointerId;

  /** A finger leaves: the stroke it drew ends, or the pinch it made goes on with the fingers left. */
  const leave = (event: PointerEvent): GestureMode => {
    pointers.delete(event.pointerId);
    const mode = state.mode;
    if (mode.kind === 'stroke' || pointers.size === 0) {
      return IDLE;
    }
    return mode.kind === 'view' && pointers.size >= 2 ? VIEW : SETTLING;
  };

  /** A pointer goes, whatever took it: `tell` says what becomes of the stroke, if it was drawing one. */
  const release = (event: PointerEvent, tell: () => void): void => {
    if (!pointers.has(event.pointerId)) {
      return;
    }
    const isDrawing = isStrokeOf(event);
    state.mode = leave(event);
    if (!isDrawing) {
      return;
    }
    tell();
  };

  const lift = (event: PointerEvent): void => release(event, () => handlers.strokeEnd(event));

  const lose = (event: PointerEvent): void => release(event, () => handlers.strokeLost());

  const cancel = (event: PointerEvent): void => release(event, () => handlers.strokeCancel());

  const move = (event: PointerEvent): void => {
    if (!pointers.has(event.pointerId)) {
      return;
    }
    const mode = state.mode;
    if (mode.kind === 'stroke' && mode.pointerId === event.pointerId) {
      pointers.set(event.pointerId, pointOf(event));
      // No button pressed any more: the finger came up where the element could not see it.
      if (event.buttons === 0) {
        lose(event);
        return;
      }
      handlers.strokeMove(event);
      return;
    }
    const from = firstPair();
    pointers.set(event.pointerId, pointOf(event));
    const to = firstPair();
    if (mode.kind !== 'view' || !from || !to) {
      return;
    }
    handlers.view(pinchChange({ from, to }));
  };

  const wheel = (event: WheelEvent): void => {
    // The page itself neither scrolls nor zooms under the board.
    event.preventDefault();
    const { ctrlKey, deltaMode, deltaX, deltaY } = event;
    changeView(wheelChange({ ctrlKey, deltaMode, deltaX, deltaY, point: pointOf(event) }));
  };

  const safariPinch = (event: Event): void => {
    event.preventDefault();
    if (!isScaleGesture(event)) {
      return;
    }
    const from = state.safariScale;
    state.safariScale = event.scale;
    changeView(scaleChange({ center: pointOf(event), from, to: event.scale }));
  };

  const resetSafariPinch = (event: Event): void => {
    event.preventDefault();
    state.safariScale = 1;
  };

  element.addEventListener('pointerdown', down, { signal });
  element.addEventListener('pointermove', move, { signal });
  element.addEventListener('pointerup', lift, { signal });
  element.addEventListener('pointercancel', cancel, { signal });
  // The pointer went elsewhere without coming up here, such as to another app. After a finger up or a cancel, which let go
  // of the capture too, the pointer is gone already.
  element.addEventListener('lostpointercapture', lose, { signal });
  element.addEventListener('wheel', wheel, { passive: false, signal });
  element.addEventListener(TOUCH_GESTURE_SAFARI_PINCH.start, resetSafariPinch, { signal });
  element.addEventListener(TOUCH_GESTURE_SAFARI_PINCH.change, safariPinch, { signal });
  element.addEventListener(TOUCH_GESTURE_SAFARI_PINCH.end, resetSafariPinch, { signal });
};
