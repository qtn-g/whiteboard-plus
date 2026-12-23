import { BOARD_CENTIMETRE } from '../../shared.constants';

import type { BoardBackground } from '../../shared.constants';
import type { InkPaper, PaperRuling } from '../../types/ink.types';

export const WHITEBOARD_APP_ID = 'whiteboard';

export const WHITEBOARD_ICON = 'pen';

/** The plus on the new board's tile, as big as a board's picture asks. */
export const BOARD_CREATE_ICON_SIZE = 40;

/** The bin beside a board's name. */
export const BOARD_REMOVE_ICON_SIZE = 22;

/** The dots' spacing at 100 %, in CSS pixels: the board's grid as it always was. */
export const BOARD_DOT_STEP = 32;

/** Plain lines, as far apart as on a pupil's lined page, in CSS pixels at 100 %. */
export const BOARD_LINE_STEP = 40;

/**
 * The writing lines of grades 1 and 2, in CSS pixels at 100 %: rows of 96 pixels (ascenders, the x-height, the
 * descenders, 32 each) with a gap of 44 above each, repeated every 140. The gap comes first, so the first row lies
 * clear of the top of the board's first screen.
 */
export const BOARD_WRITING = { band: 32, gap: 44, period: 140 } as const;

/** Music staves: five lines 12 pixels apart, one staff every 120 pixels, in the middle of its 120. */
export const BOARD_STAFF = { lineCount: 5, lineGap: 12, period: 120 } as const;

/** The icon names the boards' controls write. */
export const BOARD_ICON = {
  create: 'plus',
  empty: 'folder-open',
  list: 'folder',
  remove: 'trash-2',
} as const;

const squaresOf = (step: number): PaperRuling => ({ bands: [], lines: [{ offset: 0, tone: 'square' }], period: step });

const writingTop = BOARD_WRITING.gap;

const staffTop = (BOARD_STAFF.period - (BOARD_STAFF.lineCount - 1) * BOARD_STAFF.lineGap) / 2;

/** Each background's pattern, in CSS pixels at 100 %, from the board's origin. */
export const BOARD_PAPER: Readonly<Record<BoardBackground, InkPaper>> = {
  blank: { kind: 'blank' },
  dots: { kind: 'dots', step: BOARD_DOT_STEP },
  lines: {
    columns: undefined,
    kind: 'ruled',
    rows: { bands: [], lines: [{ offset: 0, tone: 'line' }], period: BOARD_LINE_STEP },
  },
  smallSquares: { columns: squaresOf(BOARD_CENTIMETRE / 2), kind: 'ruled', rows: squaresOf(BOARD_CENTIMETRE / 2) },
  squares: { columns: squaresOf(BOARD_CENTIMETRE), kind: 'ruled', rows: squaresOf(BOARD_CENTIMETRE) },
  staff: {
    columns: undefined,
    kind: 'ruled',
    rows: {
      bands: [],
      lines: Array.from({ length: BOARD_STAFF.lineCount }, (_, index) => ({
        offset: staffTop + index * BOARD_STAFF.lineGap,
        tone: 'staff' as const,
      })),
      period: BOARD_STAFF.period,
    },
  },
  writing: {
    columns: undefined,
    kind: 'ruled',
    rows: {
      // The x-height, lightly shaded between its top line and the baseline.
      bands: [{ from: writingTop + BOARD_WRITING.band, to: writingTop + 2 * BOARD_WRITING.band }],
      lines: [
        { offset: writingTop, tone: 'line' },
        { offset: writingTop + BOARD_WRITING.band, tone: 'line' },
        { offset: writingTop + 2 * BOARD_WRITING.band, tone: 'baseline' },
        { offset: writingTop + 3 * BOARD_WRITING.band, tone: 'line' },
      ],
      period: BOARD_WRITING.period,
    },
  },
};
