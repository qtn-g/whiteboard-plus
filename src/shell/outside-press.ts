import { OUTSIDE_PRESS_EVENTS } from './outside-press.constants';

import type { OutsidePressOptions } from '../types/dock.types';

const swallow = (event: Event): void => {
  event.preventDefault();
  event.stopImmediatePropagation();
};

/** Whether a finger or the mouse made a click: one from the keyboard, or from a screen reader, says no count. */
const isFromPointer = (event: MouseEvent): boolean => event.detail > 0;

/**
 * A press beside what is open closes it, and goes no further, a drag included: no dot on the board, no button of the
 * app pressed. Heard on the window before anything else, from the moment the pointer goes down until the next one
 * does.
 */
export const swallowOutsidePresses = ({ isInside, isOpen, onOutside, signal }: OutsidePressOptions): void => {
  let isSwallowing = false;
  const listener = { capture: true, passive: false, signal };
  window.addEventListener(
    'pointerdown',
    (event) => {
      isSwallowing = isOpen() && !isInside(event.composedPath());
      if (!isSwallowing) {
        return;
      }
      swallow(event);
      onOutside();
    },
    listener,
  );
  OUTSIDE_PRESS_EVENTS.forEach((name) => {
    window.addEventListener(
      name,
      (event) => {
        if (!isSwallowing) {
          return;
        }
        swallow(event);
      },
      listener,
    );
  });
  window.addEventListener(
    'click',
    (event) => {
      if (!(isSwallowing && isFromPointer(event))) {
        return;
      }
      swallow(event);
    },
    listener,
  );
};
