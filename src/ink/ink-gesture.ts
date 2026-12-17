import { ERASER_RADIUS, INK_COLORS, INK_WIDTHS, MIN_POINT_DISTANCE, TOOL_WIDTH_FACTOR } from './ink.constants';
import { distance, strokeHits } from './ink-geometry';
import { commit } from './ink-history';

import type {
  GestureStart,
  GestureStep,
  InkGesture,
  InkHistory,
  InkPoint,
  Stroke,
  StrokeTool,
} from '../types/ink.types';

// Pure rules for one gesture, from the finger down to the finger up: a stroke drawn, or strokes erased.

type DrawGesture = Extract<InkGesture, { kind: 'draw' }>;

type EraseGesture = Extract<InkGesture, { kind: 'erase' }>;

const extendStroke = (gesture: DrawGesture, points: readonly InkPoint[]): DrawGesture => {
  const added: InkPoint[] = [];
  points.forEach((point) => {
    const last = added.at(-1) ?? gesture.stroke.points.at(-1);
    if (last && distance(last, point) < gesture.minDistance) {
      return;
    }
    added.push(point);
  });
  if (added.length === 0) {
    return gesture;
  }
  return { ...gesture, stroke: { ...gesture.stroke, points: [...gesture.stroke.points, ...added] } };
};

const eraseAt = (gesture: EraseGesture, { points, strokes }: GestureStep): EraseGesture => {
  const touched = strokes.filter(
    (stroke) =>
      !gesture.erased.has(stroke) && points.some((point) => strokeHits(stroke, { point, radius: gesture.radius })),
  );
  if (touched.length === 0) {
    return gesture;
  }
  return { ...gesture, erased: new Set([...gesture.erased, ...touched]) };
};

const startStroke = ({ point, scale, settings }: GestureStart, tool: StrokeTool): DrawGesture => ({
  kind: 'draw',
  minDistance: MIN_POINT_DISTANCE / scale,
  stroke: {
    color: INK_COLORS[settings.color],
    points: [point],
    size: (INK_WIDTHS[settings.width] * TOOL_WIDTH_FACTOR[tool]) / scale,
    tool,
  },
});

/** A finger down: a stroke's first point, or the eraser's first touch. */
export const startGesture = (start: GestureStart): InkGesture =>
  start.settings.tool === 'eraser'
    ? eraseAt(
        { erased: new Set(), kind: 'erase', radius: ERASER_RADIUS / start.scale },
        { points: [start.point], strokes: start.strokes },
      )
    : startStroke(start, start.settings.tool);

/** The finger moves: the gesture itself when the points change nothing, so nothing needs drawing again. */
export const extendGesture = (gesture: InkGesture, step: GestureStep): InkGesture =>
  gesture.kind === 'draw' ? extendStroke(gesture, step.points) : eraseAt(gesture, step);

/** The finger up: the stroke joins the ink, or the erased strokes leave it, as one step to undo. */
export const finishGesture = (gesture: InkGesture, history: InkHistory): InkHistory => {
  if (gesture.kind === 'draw') {
    return commit(history, [...history.strokes, gesture.stroke]);
  }
  if (gesture.erased.size === 0) {
    return history;
  }
  return commit(
    history,
    history.strokes.filter((stroke) => !gesture.erased.has(stroke)),
  );
};

/** The strokes to show while a gesture is under way: the erased ones are gone at once. */
export const visibleStrokes = (gesture: InkGesture | undefined, strokes: readonly Stroke[]): readonly Stroke[] =>
  gesture?.kind === 'erase' && gesture.erased.size > 0
    ? strokes.filter((stroke) => !gesture.erased.has(stroke))
    : strokes;
