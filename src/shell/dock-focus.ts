import { DOCK_FOCUS_KEYS } from './shell.constants';

import type { DockFocus, DockFocusMove } from '../types/dock.types';
import type { DockFocusKey } from './shell.constants';

const isDockFocusKey = (key: string): key is DockFocusKey => DOCK_FOCUS_KEYS.some((each) => each === key);

/** The arrows go to the next button, round from either end; Home and End to the first and the last. */
const NEXT_FOCUS: Readonly<Record<DockFocusKey, (focus: DockFocus) => number>> = {
  ArrowLeft: ({ count, index }) => (index - 1 + count) % count,
  ArrowRight: ({ count, index }) => (index + 1) % count,
  End: ({ count }) => count - 1,
  Home: () => 0,
};

/** The button a key moves the focus to, by its place among those that take it; none for any other key. */
export const nextFocusIndex = ({ key, ...focus }: DockFocusMove): number | undefined =>
  isDockFocusKey(key) ? NEXT_FOCUS[key](focus) : undefined;
