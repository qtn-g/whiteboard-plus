import { ERASER_RADIUS, INK_COLORS, INK_WIDTHS, MIN_POINT_DISTANCE, TOOL_WIDTH_FACTOR } from './ink.constants';
import { distance, strokeHits } from './ink-geometry';
import { commit } from './ink-history';
import { alongEdge, ruledPoints } from './set-square';
import { RULED_POINT_SPACING } from './set-square.constants';

import type {
  GestureStart,
  GestureStep,
  InkGesture,
  InkHistory,
  InkPoint,
  Stroke,
  StrokeTool,
} from '../types/ink.types';
import type { SetSquareEdge } from '../types/set-square.types';

// Pure rules for one gesture, from the finger down to the finger up: a stroke drawn, or strokes erased.

type DrawGesture = Extract<InkGesture, { kind: 'draw' }>;

type EraseGesture = Extract<InkGesture, { kind: 'erase' }>;

type RuleGesture = Extract<InkGesture, { kind: 'rule' }>;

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

/** The ruled stroke goes from where it started along its edge to where the finger is now along it. */
const extendRule = (gesture: RuleGesture, points: readonly InkPoint[]): RuleGesture => {
  const last = points.at(-1);
  if (!last) {
    return gesture;
  }
  const { edge, from, spacing, stroke } = gesture;
  return {
    ...gesture,
    stroke: { ...stroke, points: ruledPoints(edge, { from, size: stroke.size, spacing, to: alongEdge(edge, last) }) },
  };
};

/**
 * A pen or highlighter down beside an edge of the set square: a straight line along that edge, a normal stroke once
 * done. The eraser erases as anywhere else.
 */
export const startRuledGesture = (start: GestureStart, edge: SetSquareEdge): InkGesture => {
  const { tool } = start.settings;
  if (tool === 'eraser') {
    return startGesture(start);
  }
  const { stroke } = startStroke(start, tool);
  const from = alongEdge(edge, start.point);
  const spacing = RULED_POINT_SPACING / start.scale;
  return {
    edge,
    from,
    kind: 'rule',
    spacing,
    stroke: { ...stroke, points: ruledPoints(edge, { from, size: stroke.size, spacing, to: from }) },
  };
};

const GESTURE_STEPS: Readonly<Record<InkGesture['kind'], (gesture: InkGesture, step: GestureStep) => InkGesture>> = {
  draw: (gesture, step) => (gesture.kind === 'draw' ? extendStroke(gesture, step.points) : gesture),
  erase: (gesture, step) => (gesture.kind === 'erase' ? eraseAt(gesture, step) : gesture),
  rule: (gesture, step) => (gesture.kind === 'rule' ? extendRule(gesture, step.points) : gesture),
};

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
  GESTURE_STEPS[gesture.kind](gesture, step);

/** The finger up: the stroke joins the ink, or the erased strokes leave it, as one step to undo. */
export const finishGesture = (gesture: InkGesture, history: InkHistory): InkHistory => {
  if (gesture.kind !== 'erase') {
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
