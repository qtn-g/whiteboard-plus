/** The app an empty pane shows, and the one a new pane opens on. */
export const LAUNCHER_APP_ID = 'launcher';

export const PERCENT = 100;

/**
 * What a whiteboard's page shows under its ink, in the order the dock offers them: plain white, today's dots, the
 * writing lines of grades 1 and 2, plain lines, squares of 5 mm and of 1 cm, and music staves.
 */
export const BOARD_BACKGROUNDS = ['blank', 'dots', 'writing', 'lines', 'smallSquares', 'squares', 'staff'] as const;

export type BoardBackground = (typeof BOARD_BACKGROUNDS)[number];

/** A new board's background, and that of every board kept before boards had one: the dots they always showed. */
export const DEFAULT_BOARD_BACKGROUND: BoardBackground = 'dots';

/**
 * A centimetre on the board, in CSS pixels at 100 %: the board's real size is unknown, so this is a guess to tune on
 * it. The squares of 1 cm and the set square's centimetres are both this long.
 */
export const BOARD_CENTIMETRE = 40;

/**
 * The most pixels a canvas holds: Safari draws no canvas past 16 777 216. A worksheet's page and the whiteboard's
 * picture both keep to it.
 */
export const CANVAS_MAX_PIXELS = 16_000_000;
