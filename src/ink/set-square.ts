import { distance } from './ink-geometry';
import { FULL_TURN, HALF_TURN, SET_SQUARE_SIZE, SET_SQUARE_TOUCH } from './set-square.constants';

import type { InkPoint } from '../types/ink.types';
import type { GuideEdge, SetSquare, SetSquareGesture, SetSquarePart, SetSquareTouch } from '../types/set-square.types';

// Pure rules for the set square: where it lies, what a finger on it does, and how a stroke beside it is ruled.

const toRadians = (degrees: number): number => (degrees * Math.PI) / HALF_TURN;

const toDegrees = (radians: number): number => (radians * HALF_TURN) / Math.PI;

/** A point of an instrument's own drawing onto the board: the set square's, its long edge's middle at 0, 0. */
export const onBoard = (square: SetSquare, [x, y]: InkPoint): InkPoint => {
  const angle = toRadians(square.angle);
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  return [square.origin[0] + x * cos - y * sin, square.origin[1] + x * sin + y * cos];
};

/** A point of the board in the drawing of an instrument that lies there: what `onBoard` undoes. */
export const offBoard = ({ angle, origin }: SetSquare, [x, y]: InkPoint): InkPoint =>
  onBoard({ angle: -angle, origin: [0, 0] }, [x - origin[0], y - origin[1]]);

/** Its three corners on the board: the long edge's left and right ends, and the right angle. */
export const setSquareCorners = (square: SetSquare): readonly [InkPoint, InkPoint, InkPoint] => {
  const { halfLength } = SET_SQUARE_SIZE;
  return [onBoard(square, [-halfLength, 0]), onBoard(square, [halfLength, 0]), onBoard(square, [0, -halfLength])];
};

/** Where its rotate handle is: on the long edge's right end, as in the design. */
export const handleCenter = (square: SetSquare): InkPoint => setSquareCorners(square)[1];

/** A set square at 0°, its middle where the pane's middle is. */
export const placeSetSquare = (center: InkPoint): SetSquare => ({
  angle: 0,
  origin: [center[0], center[1] + SET_SQUARE_SIZE.halfLength / 2],
});

const cross = (origin: InkPoint, a: InkPoint, b: InkPoint): number =>
  (a[0] - origin[0]) * (b[1] - origin[1]) - (a[1] - origin[1]) * (b[0] - origin[0]);

/** Whether a point is on the triangle, its edges included. */
const isInside = (square: SetSquare, point: InkPoint): boolean => {
  const [left, right, apex] = setSquareCorners(square);
  const sides = [cross(left, right, point), cross(right, apex, point), cross(apex, left, point)];
  return sides.every((side) => side <= 0) || sides.every((side) => side >= 0);
};

/** The part of the set square under a finger: its handle first, a finger wide whatever the zoom, then its body. */
export const setSquarePartAt = ({ point, scale, square }: SetSquareTouch): SetSquarePart | undefined => {
  if (distance(point, handleCenter(square)) <= SET_SQUARE_TOUCH.handleReach / scale) {
    return 'handle';
  }
  return isInside(square, point) ? 'body' : undefined;
};

/** Its three edges, the long one first, each with the way out of the triangle across it. */
export const setSquareEdges = (square: SetSquare): readonly GuideEdge[] => {
  const [left, right, apex] = setSquareCorners(square);
  const middle: InkPoint = [(left[0] + right[0] + apex[0]) / 3, (left[1] + right[1] + apex[1]) / 3];
  const edgeOf = (start: InkPoint, end: InkPoint): GuideEdge => {
    const length = distance(start, end);
    const normal: InkPoint = [(end[1] - start[1]) / length, -(end[0] - start[0]) / length];
    const isOutward = (start[0] - middle[0]) * normal[0] + (start[1] - middle[1]) * normal[1] > 0;
    return { end, outward: isOutward ? normal : [-normal[0], -normal[1]], start };
  };
  return [edgeOf(left, right), edgeOf(right, apex), edgeOf(apex, left)];
};

/** How far along an edge a point falls, 0 at its start and 1 at its end, kept on the edge. */
export const alongEdge = (edge: GuideEdge, point: InkPoint): number => {
  const dx = edge.end[0] - edge.start[0];
  const dy = edge.end[1] - edge.start[1];
  const lengthSquared = dx * dx + dy * dy;
  const along =
    lengthSquared === 0 ? 0 : ((point[0] - edge.start[0]) * dx + (point[1] - edge.start[1]) * dy) / lengthSquared;
  return Math.min(1, Math.max(0, along));
};

const pointAlong = (edge: GuideEdge, along: number): InkPoint => [
  edge.start[0] + (edge.end[0] - edge.start[0]) * along,
  edge.start[1] + (edge.end[1] - edge.start[1]) * along,
];

const distanceToEdge = (edge: GuideEdge, point: InkPoint): number =>
  distance(point, pointAlong(edge, alongEdge(edge, point)));

/** The nearest of some edges to a stroke's start, if a finger's width away at most: the one it is ruled along. */
export const nearestEdge = (
  edges: readonly GuideEdge[],
  { point, scale }: { readonly point: InkPoint; readonly scale: number },
): GuideEdge | undefined => {
  const reach = SET_SQUARE_TOUCH.edgeReach / scale;
  const near = edges
    .map((edge) => ({ edge, gap: distanceToEdge(edge, point) }))
    .filter(({ gap }) => gap <= reach)
    .sort((first, second) => first.gap - second.gap);
  return near[0]?.edge;
};

/** The edge of the set square a stroke started here is ruled along: the nearest within reach; none otherwise. */
export const setSquareEdgeNear = ({ square, ...touch }: SetSquareTouch): GuideEdge | undefined =>
  nearestEdge(setSquareEdges(square), touch);

/**
 * The points of a stroke ruled along an edge, from where it started to where the finger is now, both brought onto the
 * edge and kept within its ends: evenly spaced, so the pen draws an even line, and set off the edge by half the
 * stroke's width, so the ink lies against the set square rather than under it.
 */
export const ruledPoints = (
  edge: GuideEdge,
  {
    from,
    size,
    spacing,
    to,
  }: { readonly from: number; readonly to: number; readonly size: number; readonly spacing: number },
): readonly InkPoint[] => {
  const length = distance(edge.start, edge.end) * Math.abs(to - from);
  const count = Math.max(1, Math.ceil(length / spacing));
  const offset = size / 2;
  return Array.from({ length: count + 1 }, (_, index) => {
    const [x, y] = pointAlong(edge, from + ((to - from) * index) / count);
    return [x + edge.outward[0] * offset, y + edge.outward[1] * offset];
  });
};

/** An angle in degrees, from -180 excluded to 180. */
export const normalizeAngle = (angle: number): number => {
  const turned = (((angle + HALF_TURN) % FULL_TURN) + FULL_TURN) % FULL_TURN;
  return turned === 0 ? HALF_TURN : turned - HALF_TURN;
};

/** An angle near a multiple of 15° lands on it; others stay as they are. */
export const snapAngle = (angle: number): number => {
  const nearest = Math.round(angle / SET_SQUARE_TOUCH.angleStep) * SET_SQUARE_TOUCH.angleStep;
  return Math.abs(angle - nearest) <= SET_SQUARE_TOUCH.angleReach ? normalizeAngle(nearest) : normalizeAngle(angle);
};

/** A finger down on the set square: on its handle it turns it, on its body it slides it. */
export const startSetSquareGesture = ({
  part,
  point,
  square,
}: {
  readonly part: SetSquarePart;
  readonly point: InkPoint;
  readonly square: SetSquare;
}): SetSquareGesture => ({ from: point, kind: part === 'handle' ? 'turn' : 'slide', start: square });

/** The direction of a point from another, in degrees, clockwise on the screen from the right. */
export const bearing = (origin: InkPoint, point: InkPoint): number =>
  toDegrees(Math.atan2(point[1] - origin[1], point[0] - origin[0]));

const MOVES: Readonly<Record<SetSquareGesture['kind'], (gesture: SetSquareGesture, point: InkPoint) => SetSquare>> = {
  slide: ({ from, start }, point) => ({
    ...start,
    origin: [start.origin[0] + point[0] - from[0], start.origin[1] + point[1] - from[1]],
  }),
  // The handle follows the finger round the long edge's middle; near a multiple of 15°, the set square lands on it.
  turn: ({ from, start }, point) => ({
    ...start,
    angle: snapAngle(start.angle + bearing(start.origin, point) - bearing(start.origin, from)),
  }),
};

/** Where the set square is as the finger moves: slid with it, or turned by it. */
export const moveSetSquare = (gesture: SetSquareGesture, point: InkPoint): SetSquare =>
  MOVES[gesture.kind](gesture, point);
