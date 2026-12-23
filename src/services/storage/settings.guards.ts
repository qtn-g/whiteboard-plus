import { MS_PER_MINUTE, TIMER_MINUTES, TIMER_MODES } from '../../apps/timer/timer.constants';
import {
  DEFAULT_INK_SETTINGS,
  INK_COLOR_ORDER,
  INK_ERASER_ORDER,
  INK_HIGHLIGHT_ORDER,
  INK_KEPT_TOOLS,
  INK_WIDTH_ORDER,
} from '../../ink/ink.constants';
import { LAYOUT_RATIO } from '../layout/layout.constants';

import type { InkSettings } from '../../types/ink.types';
import type { LayoutState, Pane } from '../../types/layout.types';
import type { SettingGuards, Settings } from '../../types/storage.types';
import type { CountdownState, StopwatchState, TimerState } from '../../types/timer.types';

// What the database gives back is checked before the app uses it: an older version, or a broken write, may have left
// something else.

export const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isOneOf = (allowed: readonly string[], value: unknown): boolean => allowed.some((each) => each === value);

const isPane = (value: unknown): value is Pane =>
  isRecord(value) && typeof value.id === 'string' && typeof value.appId === 'string';

const PANE_COUNT_IS_VALID: Readonly<Record<LayoutState['mode'], (count: number) => boolean>> = {
  single: (count) => count === 1,
  split: (count) => count === 2,
};

export const isLayoutState = (value: unknown): value is LayoutState => {
  if (!(isRecord(value) && (value.mode === 'single' || value.mode === 'split') && Array.isArray(value.panes))) {
    return false;
  }
  const panes: readonly unknown[] = value.panes;
  return (
    panes.every(isPane) &&
    PANE_COUNT_IS_VALID[value.mode](panes.length) &&
    typeof value.ratio === 'number' &&
    value.ratio >= LAYOUT_RATIO.min &&
    value.ratio <= LAYOUT_RATIO.max &&
    panes.some((pane) => isPane(pane) && pane.id === value.focusedPaneId)
  );
};

export const isInkSettings = (value: unknown): value is InkSettings =>
  isRecord(value) &&
  isOneOf(INK_KEPT_TOOLS, value.tool) &&
  isOneOf(INK_COLOR_ORDER, value.color) &&
  isOneOf(INK_HIGHLIGHT_ORDER, value.highlight) &&
  isOneOf(INK_WIDTH_ORDER, value.width) &&
  isOneOf(INK_ERASER_ORDER, value.eraser);

/**
 * The ink settings as the app offers them now: a colour it no longer has (yellow and white went with the dock) gives
 * way to the first one, and the tool and width chosen are kept. Anything else is left for the guard to refuse.
 */
export const withKnownInkColor = (value: unknown): unknown => {
  if (!isRecord(value) || isOneOf(INK_COLOR_ORDER, value.color)) {
    return value;
  }
  return { ...value, color: DEFAULT_INK_SETTINGS.color };
};

/**
 * The ink settings with an eraser's way the app has: kept by a version before the eraser had one, or with one it no
 * longer has, the eraser rubs "Par endroits", as a real board's sponge, the tool, colour and width kept. Anything else
 * is left for the guard to refuse.
 */
export const withKnownEraser = (value: unknown): unknown => {
  if (!isRecord(value) || isOneOf(INK_ERASER_ORDER, value.eraser)) {
    return value;
  }
  return { ...value, eraser: DEFAULT_INK_SETTINGS.eraser };
};

/**
 * The ink settings with a highlighter's colour the app has: kept by a version before the highlighter had its own, or
 * with one it no longer has, it starts yellow, and the kept colour stays the pen's. Anything else is left for the
 * guard to refuse.
 */
export const withKnownHighlight = (value: unknown): unknown => {
  if (!isRecord(value) || isOneOf(INK_HIGHLIGHT_ORDER, value.highlight)) {
    return value;
  }
  return { ...value, highlight: DEFAULT_INK_SETTINGS.highlight };
};

const isBoardOfPane = (value: unknown): value is Settings['boardOfPane'] =>
  isRecord(value) && Object.values(value).every((boardId) => typeof boardId === 'string');

const isWorksheetOfPane = (value: unknown): value is Settings['worksheetOfPane'] =>
  isRecord(value) && Object.values(value).every((worksheetId) => typeof worksheetId === 'string');

const isLocale = (value: unknown): value is string => typeof value === 'string';

export const isTime = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

const isWholeMinutes = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= TIMER_MINUTES.min && value <= TIMER_MINUTES.max;

const isDuration = (value: unknown): value is number => isTime(value) && isWholeMinutes(value / MS_PER_MINUTE);

/** Whether a value names one of a mapper's keys: a status, a mode. */
export const isKeyOf = <K extends string>(map: Readonly<Record<K, unknown>>, value: unknown): value is K =>
  typeof value === 'string' && Object.hasOwn(map, value);

const IS_COUNTDOWN_OF_STATUS: Readonly<
  Record<CountdownState['status'], (value: Readonly<Record<string, unknown>>) => boolean>
> = {
  idle: () => true,
  paused: ({ durationMs, remainingMs }) =>
    isTime(remainingMs) && isTime(durationMs) && remainingMs >= 0 && remainingMs <= durationMs,
  running: ({ endsAt }) => isTime(endsAt),
};

const isCountdownState = (value: unknown): value is CountdownState =>
  isRecord(value) &&
  isKeyOf(IS_COUNTDOWN_OF_STATUS, value.status) &&
  isDuration(value.durationMs) &&
  IS_COUNTDOWN_OF_STATUS[value.status](value);

const IS_STOPWATCH_OF_STATUS: Readonly<
  Record<StopwatchState['status'], (value: Readonly<Record<string, unknown>>) => boolean>
> = {
  idle: () => true,
  paused: ({ elapsedMs }) => isTime(elapsedMs) && elapsedMs >= 0,
  running: ({ startedAt }) => isTime(startedAt),
};

const isStopwatchState = (value: unknown): value is StopwatchState =>
  isRecord(value) && isKeyOf(IS_STOPWATCH_OF_STATUS, value.status) && IS_STOPWATCH_OF_STATUS[value.status](value);

/**
 * One pane's timer, whole: a mode the app has, a countdown of whole minutes from 1 to 99 with its times, a stopwatch
 * with its own, and the stepper's minutes. Anything else, and the pane's timer opens idle on the countdown.
 */
export const isTimerState = (value: unknown): value is TimerState =>
  isRecord(value) &&
  isOneOf(TIMER_MODES, value.mode) &&
  isCountdownState(value.countdown) &&
  isStopwatchState(value.stopwatch) &&
  isWholeMinutes(value.customMinutes);

const isTimerOfPane = (value: unknown): value is Settings['timerOfPane'] =>
  isRecord(value) && Object.values(value).every(isTimerState);

/**
 * The panes' timers that can be read: a broken one is left out, so its pane opens idle, and the other panes keep
 * theirs. Anything but a record is left for the guard to refuse.
 */
export const withReadableTimers = (value: unknown): unknown =>
  isRecord(value) ? Object.fromEntries(Object.entries(value).filter(([, timer]) => isTimerState(timer))) : value;

const isTimerSound = (value: unknown): value is boolean => typeof value === 'boolean';

const isCameraId = (value: unknown): value is string => typeof value === 'string';

export const SETTING_GUARDS: SettingGuards = {
  boardOfPane: isBoardOfPane,
  camera: isCameraId,
  ink: isInkSettings,
  layout: isLayoutState,
  locale: isLocale,
  timerOfPane: isTimerOfPane,
  timerSound: isTimerSound,
  worksheetOfPane: isWorksheetOfPane,
};
