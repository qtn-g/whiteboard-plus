import { ARC_OUTLINE_CAP_STEPS, ARC_OUTLINE_TOLERANCE } from './arc-outline.constants';
import { COMPASS_ARC } from './compass.constants';

import type { ArcCircle } from '../types/arc-outline.types';
import type { InkPoint, Stroke } from '../types/ink.types';

// The outline of an arc the compass drew: as wide all along as its size, its ends round, so that a circle shows no mark
// where it closes. A felt pen's line, which thins with speed and starts thin, would. A stroke keeps only its points:
// they tell an arc, or what the eraser left of one, from a hand's line.

const minus = (a: InkPoint, b: InkPoint): InkPoint => [a[0] - b[0], a[1] - b[1]];

const cross = (a: InkPoint, b: InkPoint): number => a[0] * b[1] - a[1] * b[0];

/** The circle through three points: one with no radius, or no end to it, when they are in line. */
const circleThrough = ([a, b, c]: readonly [InkPoint, InkPoint, InkPoint]): ArcCircle => {
  const [u, v] = [minus(b, a), minus(c, a)];
  const twice = 2 * cross(u, v);
  const [uu, vv] = [u[0] * u[0] + u[1] * u[1], v[0] * v[0] + v[1] * v[1]];
  const offset: InkPoint = [(v[1] * uu - u[1] * vv) / twice, (u[0] * vv - v[0] * uu) / twice];
  return { center: [a[0] + offset[0], a[1] + offset[1]], radius: Math.hypot(...offset) };
};

/** How far the middle one of three points lies from the straight line through the two others. */
const bendOf = ([a, b, c]: readonly [InkPoint, InkPoint, InkPoint]): number => {
  const [u, v] = [minus(b, a), minus(c, a)];
  return Math.abs(cross(u, v)) / Math.hypot(...v);
};

/**
 * The circle a stroke's points follow, when the compass drew it, however much it was enlarged since: none for a hand's
 * stroke, a ruled line, which bends nowhere, or a piece too short to say. Its two ends are left out: the eraser cuts
 * between two points, a hair inside the circle.
 */
export const arcCircle = (points: readonly InkPoint[]): ArcCircle | undefined => {
  if (points.length <= COMPASS_ARC.minSegments) {
    return undefined;
  }
  const inner = points.slice(1, -1);
  const [a, b, c] = [inner[0], inner[Math.floor(inner.length / 3)], inner[Math.floor((2 * inner.length) / 3)]];
  if (!(a && b && c)) {
    return undefined;
  }
  const circle = circleThrough([a, b, c]);
  const { center, radius } = circle;
  const isBent = bendOf([a, b, c]) > ARC_OUTLINE_TOLERANCE;
  const follows = ([x, y]: InkPoint): boolean =>
    Math.abs(Math.hypot(x - center[0], y - center[1]) - radius) <= ARC_OUTLINE_TOLERANCE;
  return isBent && inner.every(follows) ? circle : undefined;
};

/** Half a circle round an arc's end, from one of its sides to the other, by way of `ahead`. */
const capOf = (end: InkPoint, { ahead, side }: { readonly side: InkPoint; readonly ahead: InkPoint }): InkPoint[] =>
  Array.from({ length: ARC_OUTLINE_CAP_STEPS - 1 }, (_, index) => {
    const angle = ((index + 1) * Math.PI) / ARC_OUTLINE_CAP_STEPS;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    return [end[0] + side[0] * cos + ahead[0] * sin, end[1] + side[1] * cos + ahead[1] * sin];
  });

/** The polygon round an arc: along its outside, round its end, back along its inside, round its start. */
export const arcOutline = (
  { points, size }: Pick<Stroke, 'points' | 'size'>,
  { center, radius }: ArcCircle,
): InkPoint[] => {
  const half = size / 2;
  const [first, second, last] = [points[0], points[1], points.at(-1)];
  if (!(first && second && last)) {
    return [];
  }
  /** From the circle's centre towards a point, as long as half the line's width. */
  const outward = (point: InkPoint): InkPoint => {
    const [x, y] = minus(point, center);
    const reach = Math.hypot(x, y);
    return [(x / reach) * half, (y / reach) * half];
  };
  const isClockwise = cross(minus(first, center), minus(second, center)) > 0;
  /** The way the arc goes at a point, as long as half the line's width. */
  const along = (point: InkPoint): InkPoint => {
    const [x, y] = outward(point);
    return isClockwise ? [-y, x] : [y, -x];
  };
  const back = ([x, y]: InkPoint): InkPoint => [-x, -y];
  // A line wider than the circle fills it: its inside stops at the centre.
  const inset = Math.min(half, radius) / half;
  const outside = points.map((point): InkPoint => {
    const [x, y] = outward(point);
    return [point[0] + x, point[1] + y];
  });
  const inside = points.map((point): InkPoint => {
    const [x, y] = outward(point);
    return [point[0] - x * inset, point[1] - y * inset];
  });
  return [
    ...outside,
    ...capOf(last, { ahead: along(last), side: outward(last) }),
    ...inside.toReversed(),
    ...capOf(first, { ahead: back(along(first)), side: back(outward(first)) }),
  ];
};
