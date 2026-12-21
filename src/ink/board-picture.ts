import { CANVAS_MAX_PIXELS } from '../shared.constants';
import { BOARD_PICTURE, THUMBNAIL_MIN_EXTENT } from './ink.constants';
import { inkExtent } from './ink-geometry';

import type { BoardPictureFrame } from '../types/board-picture.types';
import type { Stroke } from '../types/ink.types';

/**
 * The whiteboard's picture, whatever the zoom and wherever the view was slid: from the board's top left corner to its
 * farthest ink right and down, plus a margin, never smaller than the board list's picture of it, so a little writing
 * in a corner sits on a page of the board's shape. Two pixels for each board pixel, fewer for a board so large the
 * picture would hold more than a canvas does, its proportions kept.
 */
export const boardPictureFrame = (strokes: readonly Stroke[]): BoardPictureFrame => {
  const extent = inkExtent(strokes);
  const size = {
    height: Math.max(Math.ceil(extent.height) + BOARD_PICTURE.margin, THUMBNAIL_MIN_EXTENT.height),
    width: Math.max(Math.ceil(extent.width) + BOARD_PICTURE.margin, THUMBNAIL_MIN_EXTENT.width),
  };
  const scale = Math.min(BOARD_PICTURE.pixelRatio, Math.sqrt(CANVAS_MAX_PIXELS / (size.width * size.height)));
  return {
    pixels: { height: Math.floor(size.height * scale), width: Math.floor(size.width * scale) },
    scale,
    size,
  };
};
