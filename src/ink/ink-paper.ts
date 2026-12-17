import { PAPER_DOT_MIN_SCALE, PAPER_DOT_SKIP } from './ink.constants';

import type { InkPaper, PaperMark, PaperMarks, PaperRuling, PaperSpan, PaperView } from '../types/ink.types';

// Pure rules: where a page's pattern falls on a canvas, as the ink is zoomed and slid over it.

/** A ruling's lines and bands along one direction of the canvas. */
interface RulingMarks {
  readonly marks: readonly PaperMark[];
  readonly bands: readonly PaperSpan[];
}

const NO_MARKS: PaperMarks = { bands: [], columns: [], dots: undefined, rows: [] };

/**
 * How much the dots' spacing is scaled at a zoom: as much as the ink, so the dots move with it; zoomed far out, by a
 * multiple of it, the dots too close together left out. Only the dots thin out: lines and squares scale as they are.
 */
export const dotScale = (zoom: number): number =>
  zoom >= PAPER_DOT_MIN_SCALE || zoom <= 0 ? zoom : dotScale(zoom * PAPER_DOT_SKIP);

/** A remainder that is never negative: where a repeat starts on the canvas, from its first edge. */
const wrap = (value: number, period: number): number => ((value % period) + period) % period;

/** Whether a line at this place shows on a canvas this long: one starting a pixel above still shows. */
const isOnCanvas = (position: number, length: number): boolean => position > -1 && position < length;

/**
 * A ruling's lines and bands on the canvas, along one direction: `origin` is where the board's edge falls on it, in
 * CSS pixels, `scale` the zoom, and `length` the canvas's size that way. Only the repeats that show are listed.
 */
const marksAlong = ({
  length,
  origin,
  ruling,
  scale,
}: {
  readonly ruling: PaperRuling;
  readonly origin: number;
  readonly scale: number;
  readonly length: number;
}): RulingMarks => {
  const period = ruling.period * scale;
  if (!(period > 0 && length > 0)) {
    return { bands: [], marks: [] };
  }
  // Nothing before the board's own edge: a pattern starts at its top left corner, as a page does.
  const first = Math.max(0, Math.floor(-origin / period) - 1);
  const last = Math.ceil((length - origin) / period);
  const repeats = Array.from({ length: last - first + 1 }, (_, index) => first + index);
  const at = (repeat: number, offset: number): number => origin + (repeat * ruling.period + offset) * scale;
  return {
    bands: repeats
      .flatMap((repeat) => ruling.bands.map((band) => ({ from: at(repeat, band.from), to: at(repeat, band.to) })))
      .filter((band) => band.to > 0 && band.from < length),
    marks: repeats
      .flatMap((repeat) => ruling.lines.map((line) => ({ position: at(repeat, line.offset), tone: line.tone })))
      .filter((mark) => isOnCanvas(mark.position, length)),
  };
};

/** Lines down the page, and across it for squares; the bands between them. */
const ruledMarks = ({ paper, size, viewport }: PaperView): PaperMarks => {
  if (paper.kind !== 'ruled') {
    return NO_MARKS;
  }
  const rows = marksAlong({ length: size.height, origin: viewport.top, ruling: paper.rows, scale: viewport.scale });
  const columns = paper.columns
    ? marksAlong({ length: size.width, origin: viewport.left, ruling: paper.columns, scale: viewport.scale }).marks
    : [];
  return { bands: rows.bands, columns, dots: undefined, rows: rows.marks };
};

/** The dots: each sits in the middle of its square of the grid, as the board's dots always did. */
const dotMarks = ({ paper, viewport }: PaperView): PaperMarks => {
  if (paper.kind !== 'dots') {
    return NO_MARKS;
  }
  const step = paper.step * dotScale(viewport.scale);
  if (!(step > 0)) {
    return NO_MARKS;
  }
  return {
    ...NO_MARKS,
    dots: { left: wrap(viewport.left + step / 2, step), step, top: wrap(viewport.top + step / 2, step) },
  };
};

const PAPER_MARKS: Readonly<Record<InkPaper['kind'], (view: PaperView) => PaperMarks>> = {
  blank: () => NO_MARKS,
  dots: dotMarks,
  ruled: ruledMarks,
};

/**
 * What a page's pattern draws on a canvas, seen through a viewport: the lines down and across, the shaded bands and
 * the dots, in CSS pixels from the canvas's top left corner. The pattern starts at the board's top left corner, and
 * moves and zooms with the ink.
 */
export const paperMarks = (view: PaperView): PaperMarks => PAPER_MARKS[view.paper.kind](view);
