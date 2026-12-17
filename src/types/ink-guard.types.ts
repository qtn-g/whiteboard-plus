import type { InkHolder } from './ink.types';
import type { LayoutService, LayoutState, PaneId } from './layout.types';

/** Who holds ink, by pane: a pane answers for itself, whichever slot it is in. */
export interface PaneInk extends InkHolder {
  readonly paneId: () => PaneId | undefined;
}

/** A change of layout the guard may let through, as the layout rules write it. */
export type LayoutChange = (state: LayoutState) => LayoutState;

export interface InkGuardDependencies {
  readonly layout: Pick<LayoutService, 'current'>;
  /** Asks whether to lose the ink: resolves `true` to go on. */
  readonly ask: () => Promise<boolean>;
}

export interface InkGuard {
  /** Counts a pane's ink until the signal aborts. */
  track(pane: PaneInk, signal: AbortSignal): void;
  /** Whether the change would take a pane that holds ink away. Synchronous, so a tap can go on within its gesture. */
  losesInk(change: LayoutChange): boolean;
  /** Whether any pane holds ink a reload would lose. */
  holdsInk(): boolean;
  /** Asks the teacher whether to lose the ink. */
  ask(): Promise<boolean>;
}
