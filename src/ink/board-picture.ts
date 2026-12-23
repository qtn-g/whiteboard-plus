import { CANVAS_MAX_PIXELS } from '../shared.constants';
import { BOARD_PICTURE, THUMBNAIL_MIN_EXTENT } from './ink.constants';
import { inkBounds } from './ink-geometry';

import type { BoardPart, BoardPictureFrame } from '../types/board-picture.types';
import type { Stroke } from '../types/ink.types';

/** Where a picture starts along one side: at the board's origin, or a margin before the ink that lies before it. */
const startOf = (ink: number, margin: number): number => (ink < 0 ? Math.floor(ink) - margin : 0);

/**
 * The part of a whiteboard its pictures show: from its first screen's top left corner, or from its ink where that goes
 * farther up or left, to its farthest ink right and down, `margin` board pixels past it; never smaller than the board
 * list's picture, so a little writing in a corner sits on a page of the board's shape.
 */
export const boardPart = (strokes: readonly Stroke[], margin: number): BoardPart => {
  const ink = inkBounds(strokes);
  const left = startOf(ink.left, margin);
  const top = startOf(ink.top, margin);
  return {
    left,
    size: {
      height: Math.max(Math.ceil(ink.bottom) + margin - top, THUMBNAIL_MIN_EXTENT.height),
      width: Math.max(Math.ceil(ink.right) + margin - left, THUMBNAIL_MIN_EXTENT.width),
    },
    top,
  };
};

/**
 * The whiteboard's picture, whatever the zoom and wherever the view was slid: all its ink. Two pixels for each board
 * pixel, fewer for a board so large the picture would hold more than a canvas does, its proportions kept.
 */
export const boardPictureFrame = (strokes: readonly Stroke[]): BoardPictureFrame => {
  const part = boardPart(strokes, BOARD_PICTURE.margin);
  const { size } = part;
  const scale = Math.min(BOARD_PICTURE.pixelRatio, Math.sqrt(CANVAS_MAX_PIXELS / (size.width * size.height)));
  return {
    ...part,
    pixels: { height: Math.floor(size.height * scale), width: Math.floor(size.width * scale) },
    scale,
  };
};
