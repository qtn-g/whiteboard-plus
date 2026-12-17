import type { InkHolder } from './ink.types';
import type { LayoutService, LayoutState, PaneId } from './layout.types';
import type { Question } from './notifier.types';

/** Who holds ink, by pane: a pane answers for itself, whichever slot it is in. */
export interface PaneInk extends InkHolder {
  readonly paneId: () => PaneId | undefined;
  /** What to ask before its ink is lost, in its app's own words; none for the usual question. */
  readonly lossQuestion: () => Question | undefined;
}

/** A change of layout the guard may let through, as the layout rules write it. */
export type LayoutChange = (state: LayoutState) => LayoutState;

export interface InkGuardDependencies {
  readonly layout: Pick<LayoutService, 'current'>;
  /** Asks a question: resolves `true` to go on. */
  readonly confirm: (question: Question) => Promise<boolean>;
  /** The usual question: whether to lose the drawing. */
  readonly question: () => Question;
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
  /** Asks whether to make a change that loses ink: in the words of the app that loses it, where it has its own. */
  askBefore(change: LayoutChange): Promise<boolean>;
}
