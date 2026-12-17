import {
  DEFAULT_INK_SETTINGS,
  INK_COLOR_ORDER,
  INK_RECENT_COLOR_COUNT,
  INK_TOOL_ORDER,
  INK_WIDTH_ORDER,
} from '../../ink/ink.constants';
import { LAYOUT_RATIO } from '../layout/layout.constants';

import type { InkColor, InkSettings } from '../../types/ink.types';
import type { LayoutState, Pane } from '../../types/layout.types';
import type { SettingGuards, Settings } from '../../types/storage.types';

// What the database gives back is checked before the app uses it: an older version, or a broken write, may have left
// something else.

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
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
  isOneOf(INK_TOOL_ORDER, value.tool) &&
  isOneOf(INK_COLOR_ORDER, value.color) &&
  isOneOf(INK_WIDTH_ORDER, value.width);

const isInkColor = (value: unknown): value is InkColor => INK_COLOR_ORDER.some((color) => color === value);

export const isRecentColors = (value: unknown): value is readonly InkColor[] =>
  Array.isArray(value) && value.length <= INK_RECENT_COLOR_COUNT && value.every(isInkColor);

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

const isBoardOfPane = (value: unknown): value is Settings['boardOfPane'] =>
  isRecord(value) && Object.values(value).every((boardId) => typeof boardId === 'string');

const isLocale = (value: unknown): value is string => typeof value === 'string';

export const SETTING_GUARDS: SettingGuards = {
  boardOfPane: isBoardOfPane,
  ink: isInkSettings,
  layout: isLayoutState,
  locale: isLocale,
  recentColors: isRecentColors,
};
