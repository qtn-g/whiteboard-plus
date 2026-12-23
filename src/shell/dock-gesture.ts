import { DOCK_GESTURE } from './dock-gesture.constants';

import type { DockPress, PressMove, PressPoint } from '../types/dock-gesture.types';

const distance = (from: PressPoint, to: PressPoint): number => Math.hypot(to.x - from.x, to.y - from.y);

/** The pointer goes down on a tool or its tab. */
export const startPress = <Choice>(from: PressPoint, height: number): DockPress<Choice> => ({
  from,
  hasSlid: false,
  height,
  last: from,
  opened: undefined,
  resting: undefined,
});

/** The hold's time is up: a pointer still about where it went down opens the strip, one that went away does not. */
export const holdPress = <Choice>(press: DockPress<Choice>, time: number): DockPress<Choice> => {
  if (press.opened || distance(press.from, press.last) >= DOCK_GESTURE.swipe) {
    return press;
  }
  return { ...press, opened: { at: { ...press.last, time }, by: 'hold' } };
};

/** Whether the pointer goes to a choice, now the strip is open: a finger that held trembles where it is. */
const isOnItsWay = <Choice>({ hasSlid, last, opened }: DockPress<Choice>): boolean =>
  opened !== undefined && (hasSlid || opened.by === 'swipe' || distance(opened.at, last) > DOCK_GESTURE.holdSlop);

/** The pointer moved, or the strip just opened under it: a swipe up opens the strip, then the choice under it counts. */
export const movePress = <Choice>(press: DockPress<Choice>, { at, choice }: PressMove<Choice>): DockPress<Choice> => {
  const isSwipe = press.from.y - at.y >= DOCK_GESTURE.swipe;
  const opened = press.opened ?? (isSwipe ? ({ at, by: 'swipe' } as const) : undefined);
  const isSideways = Math.abs(at.x - press.from.x) > DOCK_GESTURE.slideShare * press.height;
  const moved = { ...press, hasSlid: press.hasSlid || (opened !== undefined && isSideways), last: at, opened };
  if (choice === undefined || !isOnItsWay(moved)) {
    return { ...moved, resting: undefined };
  }
  return { ...moved, resting: press.resting?.choice === choice ? press.resting : { choice, since: at.time } };
};

/**
 * The choice a release takes now: the one under the pointer, after a slide sideways or a rest on it. A quick flick that
 * merely ends on one takes none.
 */
export const takenChoice = <Choice>({ hasSlid, resting }: DockPress<Choice>, time: number): Choice | undefined => {
  if (!resting || !(hasSlid || time - resting.since >= DOCK_GESTURE.restMs)) {
    return undefined;
  }
  return resting.choice;
};
