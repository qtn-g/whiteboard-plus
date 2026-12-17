import { PERCENT } from '../shared.constants';
import { SPLIT_PULL, SPLIT_SIDE_DIRECTION } from './shell.constants';

import type {
  SplitLabelQuery,
  SplitPointer,
  SplitPull,
  SplitPullMove,
  SplitSide,
  SplitTrack,
} from '../types/split-pull.types';

/** The finger's place along the board, in percent from its left; the middle while the board has no width. */
export const pointerAlong = ({ clientX, left, width }: SplitTrack): number =>
  width > 0 ? ((clientX - left) / width) * PERCENT : PERCENT / 2;

/** The side the finger is nearer: the one it pulls the divider towards. */
const sideOf = (pointer: number): SplitSide => (pointer > PERCENT / 2 ? 'end' : 'start');

/** How far past the divider's limit the finger is, towards its side, in percent of the board: 0 within the limits. */
const overshootOf = ({ min, pointer }: SplitPointer): number =>
  Math.max(0, sideOf(pointer) === 'end' ? pointer - (PERCENT - min) : min - pointer);

/** Snapped once far enough past the limit; already snapped to that side, it holds on until nearer the limit. */
const isSnappedAt = ({
  overshoot,
  wasSnapped,
}: {
  readonly overshoot: number;
  readonly wasSnapped: boolean;
}): boolean => overshoot >= (wasSnapped ? SPLIT_PULL.snapOut : SPLIT_PULL.snapIn);

/**
 * The divider dragged past its limit: it follows the finger with a resistance, then snaps to the edge, the pane on
 * that side to close once let go. Undefined while the finger is within the limits: an ordinary drag.
 */
export const pullAt = ({ min, pointer, previous }: SplitPullMove): SplitPull | undefined => {
  const overshoot = overshootOf({ min, pointer });
  if (overshoot <= 0) {
    return undefined;
  }
  const side = sideOf(pointer);
  const isSnapped = isSnappedAt({ overshoot, wasSnapped: previous?.side === side && previous.isSnapped });
  return { isSnapped, offset: isSnapped ? min : overshoot * SPLIT_PULL.resistance, side };
};

/** The middle of the pane a snapped divider closes, in percent of the board: the pane keeps `min` percent. */
const closingPaneMiddle = ({ min, side }: { readonly min: number; readonly side: SplitSide }): number =>
  side === 'end' ? PERCENT - min / 2 : min / 2;

/**
 * Where the split's label sits while the divider is dragged, in percent of the board: under the divider, where it
 * shows, past its limit while pulled; over the pane that closes once snapped.
 */
export const dragLabelAt = ({ min, position, pull }: SplitLabelQuery): number => {
  if (!pull) {
    return position;
  }
  return pull.isSnapped
    ? closingPaneMiddle({ min, side: pull.side })
    : position + pull.offset * SPLIT_SIDE_DIRECTION[pull.side];
};
