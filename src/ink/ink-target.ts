import { canRedo, canUndo } from './ink-history';

import type { InkFrameMode, InkHistory } from '../types/ink.types';
import type { InkTargetState } from '../types/ink-target.types';

/** What the dock shows of a surface's ink: what its history can undo, redo and clear, its frame and its zoom. */
export const inkStateOf = ({
  frame,
  history,
  zoom,
}: {
  readonly frame: InkFrameMode;
  readonly history: InkHistory;
  readonly zoom: number | undefined;
}): InkTargetState => ({
  canRedo: canRedo(history),
  canUndo: canUndo(history),
  frame,
  isEmpty: history.strokes.length === 0,
  zoom,
});
