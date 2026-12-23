import type { InkSize } from './ink.types';

/** A part of the board, in board pixels: where it starts from the board's origin, and its size. */
export interface BoardPart {
  readonly left: number;
  readonly top: number;
  readonly size: InkSize;
}

/** What the whiteboard's picture holds and how sharp: the part of the board it shows, and its own pixels. */
export interface BoardPictureFrame extends BoardPart {
  /** Picture pixels for each board pixel. */
  readonly scale: number;
  /** The picture's own size, in pixels. */
  readonly pixels: InkSize;
}
