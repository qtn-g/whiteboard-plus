/** A rectangle of a PDF page, in its own coordinates: points from its bottom left, going up. */
export interface PdfBox {
  readonly xMin: number;
  readonly yMin: number;
  readonly xMax: number;
  readonly yMax: number;
}

/** What turns a page as it shows: the part of it that shows, and how far its file turns it, in degrees clockwise. */
export interface PdfPageGeometry {
  readonly box: PdfBox;
  readonly rotation: number;
}

/** A PDF transformation `[a, b, c, d, e, f]`: x' = a·x + c·y + e, y' = b·x + d·y + f. */
export type PdfMatrix = readonly [a: number, b: number, c: number, d: number, e: number, f: number];

/** A colour as a PDF writes it: red, green and blue, each from 0 to 1. */
export type PdfColor = readonly [red: number, green: number, blue: number];

/** How a stroke is painted on a page: its outline as SVG path data, in the ink's units, its colour and opacity. */
export interface StrokePaint {
  readonly path: string;
  readonly color: PdfColor;
  readonly opacity: number;
}
