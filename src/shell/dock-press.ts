import { holdPress, movePress, startPress, takenChoice } from './dock-gesture';
import { DOCK_GESTURE } from './dock-gesture.constants';

import type { DockPress, PressPoint, ToolPresses, ToolPressOptions } from '../types/dock-gesture.types';

/** The main button of the mouse, which a finger on the board presses. */
const MAIN_BUTTON = 0;

const pointOf = ({ clientX, clientY, timeStamp }: PointerEvent): PressPoint => ({
  time: timeStamp,
  x: clientX,
  y: clientY,
});

/** Whether a click comes from the keyboard or a screen reader: it counts no press of a pointer. */
export const isFromKeyboard = (event: MouseEvent): boolean => event.detail === 0;

/**
 * Follows the pointer from a tool or its tab, on the window until it goes up, wherever it goes. A tap is left to the
 * click it ends with; a hold or a swipe up opens the tool's strip, and a slide on to a choice takes it on release. A
 * press the system takes back leaves the strip open, and takes nothing.
 */
export const followToolPresses = <Choice>({
  button,
  choiceAt,
  onMark,
  onOpen,
  onTake,
  signal,
}: ToolPressOptions<Choice>): ToolPresses => {
  let press: DockPress<Choice> | undefined;
  let following: AbortController | undefined;
  let hasOpened = false;

  const stop = (): void => {
    press = undefined;
    following?.abort();
    following = undefined;
    onMark(undefined);
  };

  /** Takes the press as it is now: once it opens the strip, the click it ends with is not a tap too. */
  const update = (next: DockPress<Choice>): void => {
    const opens = !press?.opened && next.opened !== undefined;
    press = next;
    if (!opens) {
      return;
    }
    hasOpened = true;
    onOpen();
  };

  const move = (event: PointerEvent): void => {
    if (!press) {
      return;
    }
    const at = pointOf(event);
    update(press.opened ? press : movePress(press, { at, choice: undefined }));
    // The strip is there now, if the swipe just opened it: what lies under the pointer counts from here.
    update(movePress(press, { at, choice: press.opened ? choiceAt(at) : undefined }));
  };

  /** The choice a release would take now grows; one the pointer only came to, once it has rested on it. */
  const mark = (time: number): void => {
    const resting = press?.resting;
    const taken = press && takenChoice(press, time);
    onMark(taken);
    if (taken !== undefined || !resting) {
      return;
    }
    const rested = setTimeout(() => {
      if (press?.resting !== resting) {
        return;
      }
      onMark(resting.choice);
    }, DOCK_GESTURE.restMs);
    following?.signal.addEventListener('abort', () => clearTimeout(rested), { once: true });
  };

  const follow = (event: PointerEvent): void => {
    // Let go where the window could not hear it: nothing is taken.
    if (event.buttons === 0) {
      stop();
      return;
    }
    move(event);
    mark(event.timeStamp);
  };

  const end = (event: PointerEvent): void => {
    move(event);
    const taken = press && takenChoice(press, event.timeStamp);
    stop();
    if (taken === undefined) {
      return;
    }
    onTake(taken);
  };

  const start = (event: PointerEvent): void => {
    stop();
    if (!event.isPrimary || event.button !== MAIN_BUTTON) {
      return;
    }
    press = startPress(pointOf(event), button.offsetHeight);
    following = new AbortController();
    const listener = { signal: AbortSignal.any([following.signal, signal]) };
    const ofThis = (handle: (each: PointerEvent) => void) => (each: PointerEvent) => {
      if (each.pointerId !== event.pointerId) {
        return;
      }
      handle(each);
    };
    window.addEventListener('pointermove', ofThis(follow), listener);
    window.addEventListener('pointerup', ofThis(end), listener);
    window.addEventListener('pointercancel', ofThis(stop), listener);
    const hold = setTimeout(() => {
      if (!press) {
        return;
      }
      update(holdPress(press, press.from.time + DOCK_GESTURE.holdMs));
    }, DOCK_GESTURE.holdMs);
    listener.signal.addEventListener('abort', () => clearTimeout(hold), { once: true });
  };

  // A press anywhere forgets the one before: a slide let go on a choice may end with no click of its own.
  window.addEventListener(
    'pointerdown',
    () => {
      hasOpened = false;
    },
    { capture: true, signal },
  );
  button.addEventListener('pointerdown', start, { signal });

  return {
    endsPress: (click) => {
      const ends = hasOpened && !isFromKeyboard(click);
      hasOpened = false;
      return ends;
    },
  };
};
