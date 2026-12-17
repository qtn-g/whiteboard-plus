import { PANE_COVER_GRIP } from './pane-cover.constants';

import type { CoverDrag, CoverHost } from '../types/cover.types';

/**
 * How much of the pane's content shows above the cover as a finger drags its edge: as much as the finger moved down,
 * never less than none, and never so much that the edge leaves the pane.
 */
export const revealAt = ({ drag, room, start }: CoverDrag): number =>
  Math.min(Math.max(0, start + drag), Math.max(0, room - PANE_COVER_GRIP));

/** Whether an app says where its content starts below a bar of its own, as the shared screen does. */
export const isCoverHost = (element: HTMLElement): element is HTMLElement & CoverHost =>
  'coverTop' in element && typeof element.coverTop === 'function';
