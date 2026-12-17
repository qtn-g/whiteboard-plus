import type { Bus } from '@jadis/core';
import type { PaneId } from './layout.types';

// A type, not an interface: a Bus's schema needs the index signature only type literals have.
export type CoverEvents = {
  change: ReadonlySet<PaneId>;
};

/** The panes a cover hides, as the dock's "Rideau" lays it: nothing of it is kept. */
export interface CoverService {
  readonly bus: Bus<CoverEvents>;
  isCovered(paneId: PaneId): boolean;
  /** Lays the cover over a pane's content. */
  cover(paneId: PaneId): void;
  /** Takes the cover off a pane, if it has one. */
  uncover(paneId: PaneId): void;
}

/**
 * An app that says where its own content starts, below a bar of its own that the cover leaves showing, as the shared
 * screen's window does. None: the pane's header says.
 */
export interface CoverHost {
  coverTop(): number | undefined;
}

/** A finger dragging the cover's edge: how far it was revealed, and the room it has, in CSS pixels. */
export interface CoverDrag {
  readonly start: number;
  readonly drag: number;
  readonly room: number;
}
