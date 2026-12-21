import { STROKE_OPACITY } from '../../ink/ink.constants';
import { strokeOutline } from '../../ink/ink-geometry';
import { PDF_INK_DEFAULT_COLOR, PDF_QUARTER_TURN, PDF_RGB_MAX } from './pdf.constants';

import type { InkPoint, Stroke } from '../../types/ink.types';
import type { PdfBox, PdfColor, PdfMatrix, PdfPageGeometry, StrokePaint } from '../../types/pdf-ink.types';

// Pure rules: where a page's ink lands in its own coordinates, and how it is painted there.

const FULL_TURN = 4 * PDF_QUARTER_TURN;

/** A page's turn as the PDF reader takes it: a quarter turn, from 0 to 270 degrees, whatever the file wrote. */
const quarterTurn = (rotation: number): 0 | 1 | 2 | 3 => {
  const turns = Math.round((((rotation % FULL_TURN) + FULL_TURN) % FULL_TURN) / PDF_QUARTER_TURN) % 4;
  return turns === 1 || turns === 2 || turns === 3 ? turns : 0;
};

/**
 * For each quarter turn, the matrix from the ink's units, PDF points as the page shows (from its top left corner, going
 * down, the page turned as its file says), to the page's own coordinates (from its bottom left, going up). The inverse
 * of the PDF reader's own viewport at scale 1.
 */
const SHOWN_TO_PAGE: Readonly<Record<0 | 1 | 2 | 3, (box: PdfBox) => PdfMatrix>> = {
  0: ({ xMin, yMax }) => [1, 0, 0, -1, xMin, yMax],
  1: ({ xMin, yMin }) => [0, 1, 1, 0, xMin, yMin],
  2: ({ xMax, yMin }) => [-1, 0, 0, 1, xMax, yMin],
  3: ({ xMax, yMax }) => [0, -1, -1, 0, xMax, yMax],
};

/** The matrix that puts the ink drawn on a page, as it shows, on the same words in the page's own coordinates. */
export const shownToPage = ({ box, rotation }: PdfPageGeometry): PdfMatrix => SHOWN_TO_PAGE[quarterTurn(rotation)](box);

/**
 * The same, for a path written as SVG writes it, its y going down: the PDF library turns such a path upside down as it
 * draws it, which this turns back.
 */
export const svgToPage = (geometry: PdfPageGeometry): PdfMatrix => {
  const [a, b, c, d, e, f] = shownToPage(geometry);
  return [a, b, -c, -d, e, f];
};

export const applyMatrix = ([a, b, c, d, e, f]: PdfMatrix, [x, y]: InkPoint): InkPoint => [
  a * x + c * y + e,
  b * x + d * y + f,
];

/**
 * The part of a page that shows, as the PDF reader takes it: what its crop box and its media box share, or the whole
 * media box when they share nothing.
 */
export const visibleBox = ({ crop, media }: { readonly crop: PdfBox; readonly media: PdfBox }): PdfBox => {
  const shared = {
    xMax: Math.min(crop.xMax, media.xMax),
    xMin: Math.max(crop.xMin, media.xMin),
    yMax: Math.min(crop.yMax, media.yMax),
    yMin: Math.max(crop.yMin, media.yMin),
  };
  return shared.xMax > shared.xMin && shared.yMax > shared.yMin ? shared : media;
};

const HEX_COLOR = /^#(?<red>[\da-f]{2})(?<green>[\da-f]{2})(?<blue>[\da-f]{2})$/iu;

/** A stroke's colour, as the dock gives it (`#dc2626`), for a PDF; black for one it cannot read. */
const pdfColor = (color: string): PdfColor => {
  const channels = HEX_COLOR.exec(color)?.groups;
  if (!channels) {
    return PDF_INK_DEFAULT_COLOR;
  }
  const channel = (hex: string | undefined): number => Number.parseInt(hex ?? '0', 16) / PDF_RGB_MAX;
  return [channel(channels.red), channel(channels.green), channel(channels.blue)];
};

/** How far along a quadratic curve's control point a cubic curve's control points lie, to draw the same curve. */
const QUADRATIC_TO_CUBIC = 2 / 3;

/** The smallest outline with a shape: perfect-freehand's recipe needs four points. */
const MIN_OUTLINE_POINTS = 4;

const pointOf = (point: readonly number[] | undefined): InkPoint => [point?.[0] ?? 0, point?.[1] ?? 0];

const between = (from: InkPoint, to: InkPoint, along: number): InkPoint => [
  from[0] + (to[0] - from[0]) * along,
  from[1] + (to[1] - from[1]) * along,
];

const pointText = ([x, y]: InkPoint): string => `${x.toFixed(2)},${y.toFixed(2)}`;

/** A quadratic curve, from where the path is, written as the cubic curve it is. */
const cubicOf = ({
  control,
  end,
  start,
}: {
  readonly start: InkPoint;
  readonly control: InkPoint;
  readonly end: InkPoint;
}): string =>
  `C${pointText(between(start, control, QUADRATIC_TO_CUBIC))} ${pointText(between(end, control, QUADRATIC_TO_CUBIC))} ${pointText(end)}`;

/**
 * A stroke's outline as SVG path data, the same curve the board draws (perfect-freehand's recipe: a quadratic curve
 * through the middle of each side, with each corner its control point), in cubic curves only: PDF has no quadratic
 * curve, and the PDF library's own reading of SVG's smooth quadratic curves bends them out of place.
 */
export const cubicOutlinePath = (outline: readonly (readonly number[])[]): string => {
  if (outline.length < MIN_OUTLINE_POINTS) {
    return '';
  }
  const points = outline.map(pointOf);
  const middles = points.map((point, index) => between(point, points[index + 1] ?? point, 1 / 2));
  // From the first point, each corner from the second to the one before last, to the middle of its side.
  const curves = points.slice(1, -1).map((control, index) =>
    cubicOf({
      control,
      end: middles[index + 1] ?? control,
      start: index === 0 ? pointOf(outline[0]) : (middles[index] ?? control),
    }),
  );
  return `M${pointText(pointOf(outline[0]))} ${curves.join(' ')} Z`;
};

/** A stroke as the board draws it: its outline, its colour, the highlighter translucent so the words show through. */
export const strokePaint = (stroke: Stroke): StrokePaint => ({
  color: pdfColor(stroke.color),
  opacity: STROKE_OPACITY[stroke.tool],
  path: cubicOutlinePath(strokeOutline(stroke, true)),
});
