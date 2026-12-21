import type { InkSize } from './ink.types';

/** What the whiteboard's picture holds and how sharp: the part of the board it shows, and its own pixels. */
export interface BoardPictureFrame {
  /** The board from its top left corner, in board pixels. */
  readonly size: InkSize;
  /** Picture pixels for each board pixel. */
  readonly scale: number;
  /** The picture's own size, in pixels. */
  readonly pixels: InkSize;
}
