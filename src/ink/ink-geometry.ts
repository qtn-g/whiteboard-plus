import { getStroke } from 'perfect-freehand';

import { SAME_SHAPE_TOLERANCE, STROKE_OPTIONS } from './ink.constants';

import type { InkPoint, InkSize, InkTarget, InkViewport, Stroke } from '../types/ink.types';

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

/** How far the ink reaches from the origin, right and down: a whiteboard's ink starts at its top left corner. */
export const inkExtent = (strokes: readonly Stroke[]): InkSize =>
  strokes.reduce(
    (extent, stroke) =>
      stroke.points.reduce(
        (reach, [x, y]) => ({
          height: Math.max(reach.height, y + stroke.size / 2),
          width: Math.max(reach.width, x + stroke.size / 2),
        }),
        extent,
      ),
    { height: 0, width: 0 },
  );

/** A stroke drawn in units `factor` times bigger: a new stroke, as strokes never change. */
export const scaleStroke = (stroke: Stroke, factor: number): Stroke => ({
  ...stroke,
  points: stroke.points.map(([x, y]) => [x * factor, y * factor]),
  size: stroke.size * factor,
});

const distanceToSegment = (point: InkPoint, [start, end]: readonly [InkPoint, InkPoint]): number => {
  const dx = end[0] - start[0];
  const dy = end[1] - start[1];
  const lengthSquared = dx * dx + dy * dy;
  const along = lengthSquared === 0 ? 0 : ((point[0] - start[0]) * dx + (point[1] - start[1]) * dy) / lengthSquared;
  const t = Math.min(1, Math.max(0, along));
  return distance(point, [start[0] + t * dx, start[1] + t * dy]);
};

/** Whether the eraser touches a stroke: its line, widened by half its size. */
export const strokeHits = (stroke: Stroke, target: InkTarget): boolean => {
  const reach = target.radius + stroke.size / 2;
  const [first] = stroke.points;
  if (stroke.points.length === 1 && first) {
    return distance(target.point, first) <= reach;
  }
  return stroke.points.some((point, index) => {
    const previous = stroke.points[index - 1];
    return previous !== undefined && distanceToSegment(target.point, [previous, point]) <= reach;
  });
};

/** The polygon around a stroke. A stroke still being drawn keeps its end open to more points. */
export const strokeOutline = (stroke: Stroke, isComplete: boolean): number[][] =>
  getStroke(
    stroke.points.map(([x, y]) => [x, y]),
    { ...STROKE_OPTIONS[stroke.tool], last: isComplete, size: stroke.size },
  );

const midpoint = (a: readonly number[], b: readonly number[]): string =>
  `${(((a[0] ?? 0) + (b[0] ?? 0)) / 2).toFixed(2)},${(((a[1] ?? 0) + (b[1] ?? 0)) / 2).toFixed(2)}`;

const pointText = (point: readonly number[]): string => `${(point[0] ?? 0).toFixed(2)},${(point[1] ?? 0).toFixed(2)}`;

/** The outline as SVG path data, its corners smoothed with quadratic curves (perfect-freehand's own recipe). */
export const outlinePath = (outline: readonly (readonly number[])[]): string => {
  const [first, second, third] = outline;
  if (!(first && second && third) || outline.length < 4) {
    return '';
  }
  const rest = outline.slice(2, -1).map((point, index) => midpoint(point, outline[index + 3] ?? point));
  return `M${pointText(first)} Q${pointText(second)} ${midpoint(second, third)} T${rest.join(' ')} Z`;
};
