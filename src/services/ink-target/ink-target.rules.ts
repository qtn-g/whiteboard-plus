import { INK_COLOR_ORDER, INK_RECENT_COLOR_COUNT } from '../../ink/ink.constants';

import type { InkColor } from '../../types/ink.types';
import type { ColorChange } from '../../types/ink-target.types';

/**
 * The colours to show beside the one chosen: those used last, else the first ones of the palette, so that the dock
 * offers colours from the first lesson. Never the one chosen, which the menu's button shows.
 */
export const shownRecentColors = ({
  chosen,
  recent,
}: {
  readonly chosen: InkColor;
  readonly recent: readonly InkColor[] | undefined;
}): readonly InkColor[] =>
  (recent ?? INK_COLOR_ORDER).filter((color) => color !== chosen).slice(0, INK_RECENT_COLOR_COUNT);

/** The colour given up goes first; the one now chosen leaves the recent ones; the oldest goes past their count. */
export const rememberColor = ({ from, recent, to }: ColorChange): readonly InkColor[] =>
  from === to
    ? recent
    : [from, ...recent.filter((color) => color !== from && color !== to)].slice(0, INK_RECENT_COLOR_COUNT);
