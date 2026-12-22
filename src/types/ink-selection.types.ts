import type { InkBounds, InkHistory, InkPoint, InkSize, Stroke } from './ink.types';

/**
 * How a selection is moved or resized, in the ink's own units: each point is scaled by `factor` about `origin`, then
 * slid by `offset`. A move keeps the factor at 1, a resize the offset at 0.
 */
export interface SelectionTransform {
  readonly origin: InkPoint;
  readonly factor: number;
  readonly offset: InkPoint;
}

/** The ink and what is selected of it, after an edit: the selected strokes are among the strokes, in their order. */
export interface SelectionEdit {
  readonly strokes: readonly Stroke[];
  readonly selection: readonly Stroke[];
}

/** Where a finger lands on a selection: its handle enlarges or shrinks it, its frame moves it. */
export type SelectionPart = 'handle' | 'frame';

/** How far a resize may go: the smallest and the largest factor. */
export interface FactorRange {
  readonly min: number;
  readonly max: number;
}

/** A loop, or a tap, drawn with "Sélection": its points, in the ink's own units, and the view's scale. */
export interface SelectionLoop {
  readonly points: readonly InkPoint[];
  readonly scale: number;
}

/** What a selection's frame is measured from: the selected strokes, and the view's scale. */
export interface SelectionView {
  readonly selection: readonly Stroke[];
  readonly scale: number;
}

/** A finger near a selection: its frame, in the ink's own units, where the finger is, and the view's scale. */
export interface SelectionTouch {
  readonly frame: InkBounds;
  readonly point: InkPoint;
  readonly scale: number;
}

/**
 * Where the selection's bar goes, in CSS pixels: the frame on the screen, the bar's size, and the room it has, what the
 * pane's header and the dock leave free of the surface; `sides` is what a worksheet's page buttons leave free between
 * them, at their height.
 */
export interface BarPlacing {
  readonly frame: InkBounds;
  readonly bar: InkSize;
  readonly room: InkBounds;
  readonly sides: InkBounds;
}

/** A place on the screen, in CSS pixels from the surface's top left corner. */
export interface ScreenPlace {
  readonly left: number;
  readonly top: number;
}

/** A finger down on a selection with "Sélection": on its handle or inside its frame, and where it may go. */
export interface SelectionStart extends SelectionView {
  readonly part: SelectionPart;
  readonly point: InkPoint;
  /** Where its frame may go, in the ink's own units. */
  readonly limits: InkBounds;
}

/** A gesture just finished: the ink before it and after it, what was selected, and the view's scale. */
export interface SelectionAfter {
  readonly before: readonly Stroke[];
  readonly history: InkHistory;
  readonly selection: readonly Stroke[];
  readonly scale: number;
}
