/** The side of the board a pane sits on, as jl-split-view's slots name it: the left pane, the right pane. */
export type SplitSide = 'start' | 'end';

/** Where the finger dragging the divider is, in percent of the board's width, and how far the divider may go. */
export interface SplitPointer {
  /** The finger's place along the board, in percent from its left: past the divider's limits when pulled. */
  readonly pointer: number;
  /** The smallest share each pane keeps, in percent: the divider stops this far from either edge. */
  readonly min: number;
}

/**
 * The divider pulled past its limit, towards an edge: the pane on that side closes once it is let go, if snapped.
 * `offset` is how far the divider shows past its limit, in percent of the board, towards `side`.
 */
export interface SplitPull {
  readonly side: SplitSide;
  readonly isSnapped: boolean;
  readonly offset: number;
}

/** A finger dragging the divider, and the pull it gave on its last move, if any. */
export interface SplitPullMove extends SplitPointer {
  readonly previous: SplitPull | undefined;
}

/** A finger's place on the screen, and the board's left edge and width there, in CSS pixels. */
export interface SplitTrack {
  readonly clientX: number;
  readonly left: number;
  readonly width: number;
}

/** Where the divider is, in percent of the board, how far it may go, and how it is pulled past its limit, if it is. */
export interface SplitLabelQuery {
  readonly min: number;
  readonly position: number;
  readonly pull: SplitPull | undefined;
}
