import { getStroke } from 'perfect-freehand';

import { arcCircle, arcOutline } from './arc-outline';
import {
  EMPTY_BOUNDS,
  INK_MIN_IN_VIEW,
  INK_ZOOM,
  INK_ZOOM_STEP_TOLERANCE,
  INK_ZOOM_STEPS,
  LOOP_MIN_POINTS,
  PATH_DECIMALS,
  SAME_SHAPE_TOLERANCE,
  STROKE_SHAPE,
} from './ink.constants';

import type {
  BoardViewLimits,
  EraserPath,
  InkBounds,
  InkPageMargin,
  InkPoint,
  InkSegment,
  InkSize,
  InkViewport,
  LineSpan,
  Stroke,
  ViewLimits,
  ZoomDirection,
} from '../types/ink.types';
import type { ViewChange } from '../types/touch-gesture.types';

/** The ink's own units are CSS pixels, from the canvas's top left corner. */
export const IDENTITY_VIEWPORT: InkViewport = { left: 0, scale: 1, top: 0 };

/** Fits content into a box as `object-fit: contain` does, centred: the ink lands where the video shows. */
export const fitContain = (content: InkSize, box: InkSize): InkViewport => {
  const scale = Math.min(box.width / content.width, box.height / content.height);
  if (!(Number.isFinite(scale) && scale > 0)) {
    return IDENTITY_VIEWPORT;
  }
  return {
    left: (box.width - content.width * scale) / 2,
    scale,
    top: (box.height - content.height * scale) / 2,
  };
};

/**
 * Fits a page to a box's width, within its margins, from the top: a worksheet's page, as wide as its pane allows, its
 * lower part reached by sliding the view.
 */
export const fitWidth = (
  content: InkSize,
  { box, margin }: { readonly box: InkSize; readonly margin: InkPageMargin },
): InkViewport => {
  const scale = (box.width - 2 * margin.side) / content.width;
  if (!(Number.isFinite(scale) && scale > 0)) {
    return IDENTITY_VIEWPORT;
  }
  return { left: margin.side, scale, top: margin.top };
};

/** A view over a viewport: the whiteboard zoomed and slid over its ink, as the teacher moved it. */
export const composeViewports = (base: InkViewport, view: InkViewport): InkViewport => ({
  left: view.left + base.left * view.scale,
  scale: base.scale * view.scale,
  top: view.top + base.top * view.scale,
});

const clampZoom = (zoom: number): number => Math.min(INK_ZOOM.max, Math.max(INK_ZOOM.min, zoom));

/**
 * The view moved by a gesture: slid, then zoomed around the gesture's centre, which stays over the same ink. The zoom
 * keeps within its bounds; `limitView` and `limitBoardView` say how far the view may go.
 */
export const moveView = (view: InkViewport, change: ViewChange): InkViewport => {
  const scale = clampZoom(view.scale * change.zoom);
  const ratio = scale / view.scale;
  const [x, y] = change.center;
  return {
    left: x - (x - view.left - change.pan[0]) * ratio,
    scale,
    top: y - (y - view.top - change.pan[1]) * ratio,
  };
};

/**
 * One side of the view, across or down, 96 CSS pixels of the page kept in the pane at either end: `start` is how far the
 * page's edge is from the view's own place, `page` and `pane` how long they are, all in CSS pixels.
 */
const limitSide = (
  place: number,
  { page, pane, start }: { readonly page: number; readonly pane: number; readonly start: number },
): number => {
  const inView = Math.min(INK_MIN_IN_VIEW, page, pane);
  return Math.min(pane - inView - start, Math.max(inView - start - page, place));
};

/**
 * A worksheet's view brought back within its limits: its top left corner never past the pane's, and at least 96 CSS
 * pixels of the page in view on both sides, or all of it when it is smaller. A pane that shows nothing now, as behind a list, only
 * keeps its corner: it has no room to measure by.
 */
export const limitView = (view: InkViewport, { base, box, page }: ViewLimits): InkViewport => {
  if (box.width === 0 || box.height === 0) {
    return { ...view, left: Math.min(0, view.left), top: Math.min(0, view.top) };
  }
  const { scale } = composeViewports(base, view);
  return {
    left: Math.min(
      0,
      limitSide(view.left, { page: page.width * scale, pane: box.width, start: base.left * view.scale }),
    ),
    scale: view.scale,
    top: Math.min(
      0,
      limitSide(view.top, { page: page.height * scale, pane: box.height, start: base.top * view.scale }),
    ),
  };
};

/**
 * A whiteboard's view brought back within its limits. A board has no edge, so the view slides any way, up and left as
 * right and down, but at least 96 CSS pixels of its used part stay in view, so it is never lost. A pane that shows
 * nothing now has no room to measure by: the view stays as it is.
 */
export const limitBoardView = (view: InkViewport, { box, used }: BoardViewLimits): InkViewport => {
  if (box.width === 0 || box.height === 0) {
    return view;
  }
  const { scale } = view;
  return {
    left: limitSide(view.left, {
      page: (used.right - used.left) * scale,
      pane: box.width,
      start: used.left * scale,
    }),
    scale,
    top: limitSide(view.top, {
      page: (used.bottom - used.top) * scale,
      pane: box.height,
      start: used.top * scale,
    }),
  };
};

const ZOOM_STEP_FINDERS: Readonly<Record<ZoomDirection, (zoom: number) => number | undefined>> = {
  in: (zoom) => INK_ZOOM_STEPS.find((step) => step > zoom * (1 + INK_ZOOM_STEP_TOLERANCE)),
  out: (zoom) => INK_ZOOM_STEPS.findLast((step) => step < zoom * (1 - INK_ZOOM_STEP_TOLERANCE)),
};

/** The dock's next zoom, one step in or out from the zoom now: the same zoom at either end. */
export const zoomStep = (zoom: number, direction: ZoomDirection): number => ZOOM_STEP_FINDERS[direction](zoom) ?? zoom;

/** A point on the canvas, in CSS pixels, in the ink's own units. */
export const toInk = (viewport: InkViewport, point: InkPoint): InkPoint => [
  (point[0] - viewport.left) / viewport.scale,
  (point[1] - viewport.top) / viewport.scale,
];

export const distance = (a: InkPoint, b: InkPoint): number => Math.hypot(a[0] - b[0], a[1] - b[1]);

/**
 * How much the ink's units grew from one content size to the next, when the content kept its shape: the same screen
 * captured at another pixel density. None when nothing changed, or when the shape did and the picture is another one.
 */
export const rescaleFactor = (from: InkSize, to: InkSize): number | undefined => {
  const factor = to.width / from.width;
  const isSameShape = Math.abs(to.height / from.height / factor - 1) <= SAME_SHAPE_TOLERANCE;
  if (!(Number.isFinite(factor) && factor > 0 && factor !== 1 && isSameShape)) {
    return undefined;
  }
  return factor;
};

/** A stroke drawn in units `factor` times bigger: a new stroke, as strokes never change. */
export const scaleStroke = (stroke: Stroke, factor: number): Stroke => ({
  ...stroke,
  points: stroke.points.map(([x, y]) => [x * factor, y * factor]),
  size: stroke.size * factor,
});

const dot = (a: InkPoint, b: InkPoint): number => a[0] * b[0] + a[1] * b[1];

const minus = (a: InkPoint, b: InkPoint): InkPoint => [a[0] - b[0], a[1] - b[1]];

/** The whole of a segment, from its start to its end. */
const WHOLE_SPAN: LineSpan = { from: 0, to: 1 };

/** The part of a span that lies on its segment, from 0 to 1: none when it lies beyond it. */
const onSegment = ({ from, to }: LineSpan): LineSpan | undefined => {
  const span = { from: Math.max(0, from), to: Math.min(1, to) };
  return span.from <= span.to ? span : undefined;
};

/** Where `start + rate × t` lies between `min` and `max`: everywhere or nowhere when it does not change. */
const spanBetween = (
  { rate, start }: { readonly start: number; readonly rate: number },
  { max, min }: { readonly min: number; readonly max: number },
): LineSpan | undefined => {
  if (rate === 0) {
    return start >= min && start <= max ? { from: -Infinity, to: Infinity } : undefined;
  }
  const [first, second] = [(min - start) / rate, (max - start) / rate];
  return { from: Math.min(first, second), to: Math.max(first, second) };
};

const overlap = (a: LineSpan | undefined, b: LineSpan | undefined): LineSpan | undefined =>
  a && b && onSegment({ from: Math.max(a.from, b.from), to: Math.min(a.to, b.to) });

/** Where a segment passes within `reach` of a point: the roots of |start + t × (end − start) − centre|² = reach². */
const spanNearPoint = (
  [start, end]: InkSegment,
  { center, reach }: { readonly center: InkPoint; readonly reach: number },
): LineSpan | undefined => {
  const along = minus(end, start);
  const offset = minus(start, center);
  const [a, b, c] = [dot(along, along), 2 * dot(along, offset), dot(offset, offset) - reach * reach];
  if (a === 0) {
    return c <= 0 ? WHOLE_SPAN : undefined;
  }
  const discriminant = b * b - 4 * a * c;
  if (discriminant < 0) {
    return undefined;
  }
  const root = Math.sqrt(discriminant);
  return onSegment({ from: (-b - root) / (2 * a), to: (-b + root) / (2 * a) });
};

/** Where a segment passes through the band beside another, within `reach` of it, between its two ends. */
const spanBesideSegment = (
  segment: InkSegment,
  { guide: [from, to], reach }: { readonly guide: InkSegment; readonly reach: number },
): LineSpan | undefined => {
  const length = distance(from, to);
  if (length === 0) {
    return undefined;
  }
  const unit: InkPoint = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
  const normal: InkPoint = [-unit[1], unit[0]];
  const start = minus(segment[0], from);
  const along = minus(segment[1], segment[0]);
  return overlap(
    spanBetween({ rate: dot(along, unit), start: dot(start, unit) }, { max: length, min: 0 }),
    spanBetween({ rate: dot(along, normal), start: dot(start, normal) }, { max: reach, min: -reach }),
  );
};

/**
 * Where a segment passes within `reach` of another, the eraser's: its round ends and the band between them. A shape
 * with no hollow, so the line crosses it once, from the first place it enters to the last place it leaves.
 */
const spanNearSegment = (
  segment: InkSegment,
  { guide, reach }: { readonly guide: InkSegment; readonly reach: number },
): LineSpan | undefined => {
  const spans = [
    spanNearPoint(segment, { center: guide[0], reach }),
    spanNearPoint(segment, { center: guide[1], reach }),
    spanBesideSegment(segment, { guide, reach }),
  ].filter((span) => span !== undefined);
  if (spans.length === 0) {
    return undefined;
  }
  return { from: Math.min(...spans.map(({ from }) => from)), to: Math.max(...spans.map(({ to }) => to)) };
};

/** A line's segments, from each point to the next; a single point is a segment of no length, a touch. */
const segmentsOf = (points: readonly InkPoint[]): InkSegment[] => {
  const [first] = points;
  if (points.length === 1 && first) {
    return [[first, first]];
  }
  return points.slice(1).map((point, index) => [points[index] ?? point, point]);
};

const boundsOf = (points: readonly InkPoint[]): InkBounds =>
  points.reduce<InkBounds>(
    (bounds, [x, y]) => ({
      bottom: Math.max(bounds.bottom, y),
      left: Math.min(bounds.left, x),
      right: Math.max(bounds.right, x),
      top: Math.min(bounds.top, y),
    }),
    EMPTY_BOUNDS,
  );

// A finished stroke never changes: its box is measured once.
const strokeBoxes = new WeakMap<Stroke, InkBounds>();

/** The box round a stroke's points, its width left out. */
export const strokeBounds = (stroke: Stroke): InkBounds => {
  const cached = strokeBoxes.get(stroke);
  if (cached) {
    return cached;
  }
  const bounds = boundsOf(stroke.points);
  strokeBoxes.set(stroke, bounds);
  return bounds;
};

/** The box round all the ink, its width included: `EMPTY_BOUNDS` when there is none. */
export const inkBounds = (strokes: readonly Stroke[]): InkBounds =>
  strokes.reduce<InkBounds>((bounds, stroke) => {
    const { bottom, left, right, top } = strokeBounds(stroke);
    const reach = stroke.size / 2;
    return {
      bottom: Math.max(bounds.bottom, bottom + reach),
      left: Math.min(bounds.left, left - reach),
      right: Math.max(bounds.right, right + reach),
      top: Math.min(bounds.top, top - reach),
    };
  }, EMPTY_BOUNDS);

/** The used part of a whiteboard: its first screen, where it opens, and its ink, wherever it was written. */
export const boardUsed = (strokes: readonly Stroke[], firstScreen: InkSize): InkBounds => {
  const ink = inkBounds(strokes);
  return {
    bottom: Math.max(firstScreen.height, ink.bottom),
    left: Math.min(0, ink.left),
    right: Math.max(firstScreen.width, ink.right),
    top: Math.min(0, ink.top),
  };
};

/** Whether two boxes come within `reach` of each other: when they do not, nothing in one reaches the other. */
const boundsMeet = ([a, b]: readonly [InkBounds, InkBounds], reach: number): boolean =>
  a.left - reach <= b.right && b.left - reach <= a.right && a.top - reach <= b.bottom && b.top - reach <= a.bottom;

/**
 * Where the eraser's path reaches a stroke, as places along its points: 2.5 is halfway from its third point to its
 * fourth. The eraser reaches a stroke's line within its radius and half the stroke's size: its round edge, too, stays
 * out of the eraser's way. In order, none overlapping another.
 */
const erasedSpans = (stroke: Stroke, path: EraserPath): LineSpan[] => {
  const reach = path.radius + stroke.size / 2;
  if (stroke.points.length === 0 || !boundsMeet([strokeBounds(stroke), boundsOf(path.points)], reach)) {
    return [];
  }
  const guides = segmentsOf(path.points);
  const spans = segmentsOf(stroke.points).flatMap((segment, index) =>
    guides
      .map((guide) => spanNearSegment(segment, { guide, reach }))
      .filter((span) => span !== undefined)
      .map(({ from, to }) => ({ from: index + from, to: index + to })),
  );
  return mergeSpans(spans);
};

/** Spans that overlap or touch made one, in order. The list is built here: it grows in place, as a fast rub needs. */
const mergeSpans = (spans: readonly LineSpan[]): LineSpan[] =>
  spans
    .toSorted((a, b) => a.from - b.from)
    .reduce<LineSpan[]>((merged, span) => {
      const last = merged.at(-1);
      if (last && span.from <= last.to) {
        merged.splice(-1, 1, { from: last.from, to: Math.max(last.to, span.to) });
        return merged;
      }
      merged.push(span);
      return merged;
    }, []);

/** The stretches of a line from 0 to `length` that none of the spans covers, in order: before, between and after them. */
const spansLeft = (spans: readonly LineSpan[], length: number): LineSpan[] => {
  const starts = [0, ...spans.map(({ to }) => to)];
  const ends = [...spans.map(({ from }) => from), length];
  return starts
    .map((from, index) => ({ from: Math.max(0, from), to: Math.min(length, ends[index] ?? length) }))
    .filter(({ from, to }) => to > from);
};

/** A place along a stroke's points: one of its points where the place is whole, else between two of them. */
const pointAlong = (points: readonly InkPoint[], place: number): InkPoint | undefined => {
  if (Number.isInteger(place)) {
    return points[place];
  }
  const index = Math.floor(place);
  const [start, end] = [points[index], points[index + 1]];
  const t = place - index;
  return start && end && [start[0] + t * (end[0] - start[0]), start[1] + t * (end[1] - start[1])];
};

/** The points of a stretch of a line: its two ends, wherever they fall, and every point between them. */
const pointsAlong = (points: readonly InkPoint[], { from, to }: LineSpan): readonly InkPoint[] =>
  [pointAlong(points, from), ...points.filter((_, index) => index > from && index < to), pointAlong(points, to)].filter(
    (point) => point !== undefined,
  );

/**
 * What is left of a line that closes on its first point, as a circle the compass drew: its first piece and its last,
 * which meet where it closes, made one that runs through it. As they are when the line is open, or cut there.
 */
const joinWhereClosed = (
  pieces: readonly (readonly InkPoint[])[],
  points: readonly InkPoint[],
): readonly (readonly InkPoint[])[] => {
  const [first, ...others] = pieces;
  const last = others.at(-1);
  const [start, end] = [points[0], points.at(-1)];
  if (!(first && last && start && end) || distance(start, end) > 0) {
    return pieces;
  }
  const meets = first[0] === start && last.at(-1) === end;
  return meets ? [...others.slice(0, -1), [...last, ...first.slice(1)]] : pieces;
};

/** Whether the eraser touches a stroke anywhere along its path: its line, widened by half its size. */
export const strokeHits = (stroke: Stroke, path: EraserPath): boolean => erasedSpans(stroke, path).length > 0;

/**
 * The pieces of a stroke the eraser's path leaves, each with the stroke's tool, colour and size, cut where its round
 * end stays outside the eraser's reach, its points from its first cut to its last. A circle cut once stays one piece.
 * The stroke itself when the eraser does not touch it; nothing of a dot it touches.
 */
export const cutStroke = (stroke: Stroke, path: EraserPath): readonly Stroke[] => {
  const erased = erasedSpans(stroke, path);
  if (erased.length === 0) {
    return [stroke];
  }
  const { points } = stroke;
  const pieces = spansLeft(erased, points.length - 1).map((span) => pointsAlong(points, span));
  return joinWhereClosed(pieces, points).map((piece) => ({ ...stroke, points: piece }));
};

/** A loop's edges, closed from its end straight back to its start, as the finger lifted closes it. */
const loopEdges = (loop: readonly InkPoint[]): InkSegment[] =>
  loop.map((point, index): InkSegment => [point, loop[(index + 1) % loop.length] ?? point]);

/** Whether a ray from the point to the right crosses an edge: once per edge, its lower end included, its upper not. */
const rayCrosses = ([x, y]: InkPoint, [[x1, y1], [x2, y2]]: InkSegment): boolean =>
  y1 > y !== y2 > y && x < x1 + ((y - y1) * (x2 - x1)) / (y2 - y1);

/**
 * Whether a point lies inside a loop drawn round it, closed from its end back to its start: a ray from it crosses the
 * loop's edges an odd number of times. A loop of fewer than three points encloses nothing.
 */
export const isInsideLoop = (point: InkPoint, loop: readonly InkPoint[]): boolean =>
  loop.length >= LOOP_MIN_POINTS && isInsideEdges(point, loopEdges(loop));

/** Whether a point lies inside a closed loop given by its edges. */
const isInsideEdges = (point: InkPoint, edges: readonly InkSegment[]): boolean =>
  edges.filter((edge) => rayCrosses(point, edge)).length % 2 === 1;

const crossOf = (a: InkPoint, b: InkPoint): number => a[0] * b[1] - a[1] * b[0];

/** Where a segment crosses another, as a fraction of the way along the first: none when they do not cross. */
const crossingAlong = ([start, end]: InkSegment, [from, to]: InkSegment): number | undefined => {
  const along = minus(end, start);
  const edge = minus(to, from);
  const denominator = crossOf(along, edge);
  if (denominator === 0) {
    return undefined;
  }
  const offset = minus(from, start);
  const t = crossOf(offset, edge) / denominator;
  const u = crossOf(offset, along) / denominator;
  return t > 0 && t < 1 && u >= 0 && u <= 1 ? t : undefined;
};

/** How long the part of a segment inside a loop is: cut where it crosses the loop, each piece in or out whole. */
const lengthInsideLoop = (segment: InkSegment, edges: readonly InkSegment[]): number => {
  const [start, end] = segment;
  const cuts = [0, ...edges.map((edge) => crossingAlong(segment, edge)).filter((t) => t !== undefined), 1].toSorted(
    (a, b) => a - b,
  );
  const length = distance(start, end);
  return cuts.slice(1).reduce((inside, to, index) => {
    const from = cuts[index] ?? to;
    const middle = (from + to) / 2;
    const point: InkPoint = [start[0] + middle * (end[0] - start[0]), start[1] + middle * (end[1] - start[1])];
    return isInsideEdges(point, edges) ? inside + (to - from) * length : inside;
  }, 0);
};

/**
 * Whether a loop's edge may cross a line within a box, or a ray to the right from a point of it: the others change
 * nothing to what is inside, and a big loop has hundreds.
 */
const mayCross = ([[x1, y1], [x2, y2]]: InkSegment, box: InkBounds): boolean =>
  Math.max(x1, x2) >= box.left && Math.max(y1, y2) >= box.top && Math.min(y1, y2) <= box.bottom;

/**
 * The share of a line's length that lies inside a loop, from 0 to 1. A dot, or a line of no length, is all inside or
 * all outside, as its point is.
 */
export const shareInsideLoop = (points: readonly InkPoint[], loop: readonly InkPoint[]): number => {
  const [first] = points;
  const box = boundsOf(points);
  if (!first || loop.length < LOOP_MIN_POINTS || !boundsMeet([box, boundsOf(loop)], 0)) {
    return 0;
  }
  const segments = segmentsOf(points);
  const length = segments.reduce((total, [start, end]) => total + distance(start, end), 0);
  if (length === 0) {
    return isInsideLoop(first, loop) ? 1 : 0;
  }
  const edges = loopEdges(loop).filter((edge) => mayCross(edge, box));
  return segments.reduce((inside, segment) => inside + lengthInsideLoop(segment, edges), 0) / length;
};

/**
 * The polygon around a stroke: an arc the compass drew, even all along; any other as its tool shapes it. A stroke still
 * being drawn keeps its end open to more points.
 */
export const strokeOutline = (stroke: Stroke, isComplete: boolean): (readonly number[])[] => {
  const circle = arcCircle(stroke.points);
  if (circle) {
    return arcOutline(stroke, circle);
  }
  return getStroke(
    stroke.points.map(([x, y]) => [x, y]),
    { ...STROKE_SHAPE[stroke.tool], last: isComplete, size: stroke.size },
  );
};

const pathPair = (x: number, y: number): string => `${x.toFixed(PATH_DECIMALS)},${y.toFixed(PATH_DECIMALS)}`;

const midpoint = (a: readonly number[], b: readonly number[]): string =>
  pathPair(((a[0] ?? 0) + (b[0] ?? 0)) / 2, ((a[1] ?? 0) + (b[1] ?? 0)) / 2);

const pointText = (point: readonly number[]): string => pathPair(point[0] ?? 0, point[1] ?? 0);

/** The outline as SVG path data, its corners smoothed with quadratic curves (perfect-freehand's own recipe). */
export const outlinePath = (outline: readonly (readonly number[])[]): string => {
  const [first, second, third] = outline;
  if (!(first && second && third) || outline.length < 4) {
    return '';
  }
  const rest = outline.slice(2, -1).map((point, index) => midpoint(point, outline[index + 3] ?? point));
  return `M${pointText(first)} Q${pointText(second)} ${midpoint(second, third)} T${rest.join(' ')} Z`;
};
