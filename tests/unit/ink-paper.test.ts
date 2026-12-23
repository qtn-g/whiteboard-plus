import { describe, expect, it } from 'vitest';

import { BOARD_PAPER } from '../../src/apps/whiteboard/whiteboard.constants';
import { dotScale, paperMarks } from '../../src/ink/ink-paper';

import type { InkPaper, InkViewport } from '../../src/types/ink.types';

const SIZE = { height: 300, width: 200 };

const at = (scale: number, place: Partial<InkViewport> = {}): InkViewport => ({ left: 0, scale, top: 0, ...place });

const rowsOf = (paper: InkPaper, viewport: InkViewport): number[] =>
  paperMarks({ paper, size: SIZE, viewport }).rows.map((mark) => mark.position);

describe('dotScale', () => {
  it('zooms the dots with the ink', () => {
    expect([dotScale(1), dotScale(2), dotScale(0.5)]).toEqual([1, 2, 0.5]);
  });

  it('leaves dots out zoomed far out, so they never crowd', () => {
    expect([dotScale(0.4), dotScale(0.25)]).toEqual([0.8, 0.5]);
  });
});

describe('paperMarks', () => {
  it('draws nothing on a blank page', () => {
    expect(paperMarks({ paper: BOARD_PAPER.blank, size: SIZE, viewport: at(1) })).toEqual({
      bands: [],
      columns: [],
      dots: undefined,
      rows: [],
    });
  });

  it('puts lines 40 pixels apart from the board’s top at 100 %, and zooms them with the ink', () => {
    expect(rowsOf(BOARD_PAPER.lines, at(1))).toEqual([0, 40, 80, 120, 160, 200, 240, 280]);
    expect(rowsOf(BOARD_PAPER.lines, at(0.5))).toEqual(Array.from({ length: 15 }, (_, index) => index * 20));
    expect(rowsOf(BOARD_PAPER.lines, at(2))).toEqual([0, 80, 160, 240]);
  });

  it('moves the lines with the ink as the view slides', () => {
    expect(rowsOf(BOARD_PAPER.lines, at(1, { top: -30 }))).toEqual([10, 50, 90, 130, 170, 210, 250, 290]);
  });

  it('goes on up and left of the board’s origin: the board has no edge', () => {
    const marks = paperMarks({ paper: BOARD_PAPER.squares, size: SIZE, viewport: at(1, { left: 90, top: 130 }) });

    expect(marks.columns.map((mark) => mark.position)).toEqual([10, 50, 90, 130, 170]);
    expect(marks.rows.map((mark) => mark.position)).toEqual([10, 50, 90, 130, 170, 210, 250, 290]);
  });

  it('draws the writing lines of grades 1 and 2: four lines a row, a stronger baseline, the x-height shaded', () => {
    const marks = paperMarks({ paper: BOARD_PAPER.writing, size: SIZE, viewport: at(1) });

    // The last line of the row before, then the first whole row.
    expect(marks.rows.slice(0, 5)).toEqual([
      { position: 0, tone: 'line' },
      { position: 44, tone: 'line' },
      { position: 76, tone: 'line' },
      { position: 108, tone: 'baseline' },
      { position: 140, tone: 'line' },
    ]);
    expect(marks.rows[5]).toEqual({ position: 184, tone: 'line' });
    expect(marks.bands.slice(0, 2)).toEqual([
      { from: 76, to: 108 },
      { from: 216, to: 248 },
    ]);
  });

  it('scales the writing lines at 50 % and 200 % without leaving any out', () => {
    expect(rowsOf(BOARD_PAPER.writing, at(0.5)).slice(0, 5)).toEqual([0, 22, 38, 54, 70]);
    expect(rowsOf(BOARD_PAPER.writing, at(2))).toEqual([0, 88, 152, 216, 280]);
  });

  it('draws squares down and across, 5 mm and 1 cm, from the board’s top left corner', () => {
    const small = paperMarks({ paper: BOARD_PAPER.smallSquares, size: SIZE, viewport: at(1) });
    const big = paperMarks({ paper: BOARD_PAPER.squares, size: SIZE, viewport: at(2, { left: -10, top: -100 }) });

    expect(small.columns.map((mark) => mark.position)).toEqual(Array.from({ length: 10 }, (_, index) => index * 20));
    expect(small.rows).toHaveLength(15);
    expect(big.columns.map((mark) => mark.position)).toEqual([70, 150]);
    expect(big.rows.map((mark) => mark.position)).toEqual([60, 140, 220]);
    expect(big.rows[0]?.tone).toBe('square');
  });

  it('draws staves of five lines 12 pixels apart, every 120 pixels', () => {
    expect(rowsOf(BOARD_PAPER.staff, at(1)).slice(0, 6)).toEqual([36, 48, 60, 72, 84, 156]);
    expect(rowsOf(BOARD_PAPER.staff, at(0.5)).slice(0, 6)).toEqual([18, 24, 30, 36, 42, 78]);
  });

  it('puts each dot in the middle of its square of the grid, and leaves dots out zoomed far out', () => {
    const dotsAt = (viewport: InkViewport) => paperMarks({ paper: BOARD_PAPER.dots, size: SIZE, viewport }).dots;

    expect(dotsAt(at(1))).toEqual({ left: 16, step: 32, top: 16 });
    expect(dotsAt(at(2))).toEqual({ left: 32, step: 64, top: 32 });
    expect(dotsAt(at(0.25))).toEqual({ left: 8, step: 16, top: 8 });
    expect(dotsAt(at(1, { left: -10, top: -40 }))).toEqual({ left: 6, step: 32, top: 8 });
  });
});
