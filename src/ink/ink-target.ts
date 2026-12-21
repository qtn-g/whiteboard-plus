import { canRedo, canUndo } from './ink-history';

import type { InkFrameMode, InkHistory } from '../types/ink.types';
import type { InkPageState, InkSaveState, InkTargetState } from '../types/ink-target.types';

/**
 * What the dock shows of a surface's ink: what its history can undo, redo and clear, its frame, its zoom, its page
 * when it has one, and whether it saves with no frame.
 */
export const inkStateOf = ({
  frame,
  history,
  page,
  save,
  zoom,
}: {
  readonly frame: InkFrameMode;
  readonly history: InkHistory;
  readonly zoom: number | undefined;
  readonly page?: InkPageState;
  readonly save?: InkSaveState;
}): InkTargetState => ({
  canRedo: canRedo(history),
  canUndo: canUndo(history),
  frame,
  isEmpty: history.strokes.length === 0,
  zoom,
  ...(page ? { page } : {}),
  ...(save === undefined ? {} : { save }),
});
