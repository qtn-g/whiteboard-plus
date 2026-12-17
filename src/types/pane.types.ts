import type { InkTarget } from './ink-target.types';

/** The ink a focused pane gives the dock, and what takes it back. */
export interface InkAttachment {
  readonly target: InkTarget;
  readonly controller: AbortController;
}
