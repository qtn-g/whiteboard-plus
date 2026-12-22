import { startSweep, sweepPoints, turnSweep } from './compass';
import { ERASER_RADIUS, INK_COLORS, INK_WIDTHS, MIN_POINT_DISTANCE, TOOL_WIDTH_FACTOR } from './ink.constants';
import { cutStroke, distance, strokeHits } from './ink-geometry';
import { commit } from './ink-history';
import { alongEdge, ruledPoints } from './set-square';
import { RULED_POINT_SPACING } from './set-square.constants';

import type { Compass } from '../types/compass.types';
import type {
  EraserPath,
  GestureStart,
  GestureStep,
  InkEraser,
  InkGesture,
  InkHistory,
  InkPoint,
  InkTool,
  Stroke,
  StrokeTool,
} from '../types/ink.types';
import type { GuideEdge } from '../types/set-square.types';

// Pure rules for one gesture, from the finger down to the finger up: a stroke drawn, ruled or
// turned with the compass, strokes erased, or ink rubbed out.

type ArcGesture = Extract<InkGesture, { kind: 'arc' }>;

type DrawGesture = Extract<InkGesture, { kind: 'draw' }>;

type EraseGesture = Extract<InkGesture, { kind: 'erase' }>;

type RuleGesture = Extract<InkGesture, { kind: 'rule' }>;

type RubGesture = Extract<InkGesture, { kind: 'rub' }>;

type ErasingGesture = EraseGesture | RubGesture;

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

/** The way the eraser went since its last point, through the points the board reported, in order. */
const pathOf = (gesture: ErasingGesture, points: readonly InkPoint[]): EraserPath => ({
  points: [gesture.last, ...points],
  radius: gesture.radius,
});

/** "Trait entier": every stroke the eraser's way touches goes, whole. */
const eraseAlong = (gesture: EraseGesture, { points, strokes }: GestureStep): EraseGesture => {
  const last = points.at(-1);
  if (!last) {
    return gesture;
  }
  const path = pathOf(gesture, points);
  const touched = strokes.filter((stroke) => !gesture.erased.has(stroke) && strokeHits(stroke, path));
  return {
    ...gesture,
    erased: touched.length === 0 ? gesture.erased : new Set([...gesture.erased, ...touched]),
    last,
  };
};

const lengthOf = ({ points }: Stroke): number =>
  points.reduce((length, point, index) => length + distance(points[index - 1] ?? point, point), 0);

/**
 * A stroke cut by the eraser's way: the stroke itself when the eraser does not touch it, else the pieces it leaves, a
 * piece with no length of its own beyond the eraser's edge, a crumb, going with the rest.
 */
const rubStroke = (
  stroke: Stroke,
  { minLength, path }: { readonly path: EraserPath; readonly minLength: number },
): readonly Stroke[] => {
  const pieces = cutStroke(stroke, path);
  return pieces[0] === stroke ? pieces : pieces.filter((piece) => lengthOf(piece) >= minLength);
};

/** The pieces a rub has left so far of a stroke of the ink: the stroke itself while the eraser has not crossed it. */
const piecesOf = (cuts: RubGesture['cuts'], stroke: Stroke): readonly Stroke[] => cuts.get(stroke) ?? [stroke];

/**
 * The ink as it is now, each stroke a rub crossed in the place of its pieces: the same ink when it crossed none of
 * them, a stroke drawn, undone or redone during the rub kept as the ink has it.
 */
const rubbedInk = (cuts: RubGesture['cuts'], strokes: readonly Stroke[]): readonly Stroke[] =>
  strokes.some((stroke) => cuts.has(stroke)) ? strokes.flatMap((stroke) => piecesOf(cuts, stroke)) : strokes;

/**
 * "Par endroits": the ink the eraser's way passes over goes, every stroke of the ink as it is now cut there. The pieces
 * are kept by the stroke they came from, so the rub never puts back the ink as it was when the finger went down.
 */
const rubAlong = (gesture: RubGesture, { points, strokes }: GestureStep): RubGesture => {
  const last = points.at(-1);
  if (!last) {
    return gesture;
  }
  const options = { minLength: gesture.minLength, path: pathOf(gesture, points) };
  const cut = strokes.flatMap((stroke): [Stroke, readonly Stroke[]][] => {
    const pieces = piecesOf(gesture.cuts, stroke);
    const rubbed = pieces.map((piece) => rubStroke(piece, options));
    return rubbed.some((left, index) => left[0] !== pieces[index]) ? [[stroke, rubbed.flat()]] : [];
  });
  return { ...gesture, cuts: cut.length === 0 ? gesture.cuts : new Map([...gesture.cuts, ...cut]), last };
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
 * A pen or highlighter down beside an instrument's edge: a straight line along that edge, a normal stroke once
 * done. The eraser erases as anywhere else.
 */
export const startRuledGesture = (start: GestureStart, edge: GuideEdge): InkGesture => {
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

/** What the compass draws with: always ink, the pen's when the tool chosen leaves none. */
const COMPASS_TOOL: Readonly<Record<InkTool, StrokeTool>> = {
  eraser: 'pen',
  highlighter: 'highlighter',
  pen: 'pen',
};

/** A finger down on the compass's pencil: an arc in the colour and width chosen, with no point until it turns. */
export const startArcGesture = (start: GestureStart, compass: Compass): InkGesture => ({
  kind: 'arc',
  stroke: { ...startStroke(start, COMPASS_TOOL[start.settings.tool]).stroke, points: [] },
  sweep: startSweep({ compass, point: start.point, scale: start.scale }),
});

/** The arc goes from where the pencil began to where it is now: the compass turned through every point reported. */
const extendArc = (gesture: ArcGesture, points: readonly InkPoint[]): ArcGesture => {
  const sweep = points.reduce(turnSweep, gesture.sweep);
  return sweep === gesture.sweep
    ? gesture
    : { ...gesture, stroke: { ...gesture.stroke, points: sweepPoints(sweep) }, sweep };
};

const GESTURE_STEPS: Readonly<Record<InkGesture['kind'], (gesture: InkGesture, step: GestureStep) => InkGesture>> = {
  arc: (gesture, step) => (gesture.kind === 'arc' ? extendArc(gesture, step.points) : gesture),
  draw: (gesture, step) => (gesture.kind === 'draw' ? extendStroke(gesture, step.points) : gesture),
  erase: (gesture, step) => (gesture.kind === 'erase' ? eraseAlong(gesture, step) : gesture),
  rub: (gesture, step) => (gesture.kind === 'rub' ? rubAlong(gesture, step) : gesture),
  rule: (gesture, step) => (gesture.kind === 'rule' ? extendRule(gesture, step.points) : gesture),
};

/** The eraser's first touch, its reach set in CSS pixels, in either of its ways. */
const ERASER_STARTS: Readonly<Record<InkEraser, (start: GestureStart) => InkGesture>> = {
  part: ({ point, scale, strokes }) =>
    rubAlong(
      {
        cuts: new Map(),
        kind: 'rub',
        last: point,
        minLength: MIN_POINT_DISTANCE / scale,
        radius: ERASER_RADIUS / scale,
      },
      { points: [point], strokes },
    ),
  stroke: ({ point, scale, strokes }) =>
    eraseAlong(
      { erased: new Set(), kind: 'erase', last: point, radius: ERASER_RADIUS / scale },
      { points: [point], strokes },
    ),
};

/** A finger down: a stroke's first point, or the eraser's first touch, in the way chosen for it. */
export const startGesture = (start: GestureStart): InkGesture =>
  start.settings.tool === 'eraser'
    ? ERASER_STARTS[start.settings.eraser](start)
    : startStroke(start, start.settings.tool);

/** The finger moves: the gesture as it goes on. `showsChange` says whether it needs drawing again. */
export const extendGesture = (gesture: InkGesture, step: GestureStep): InkGesture =>
  GESTURE_STEPS[gesture.kind](gesture, step);

/** What of a gesture shows: its stroke, the strokes it erased, or the pieces it left of the strokes it rubbed. */
const SHOWN_OF: Readonly<Record<InkGesture['kind'], (gesture: InkGesture) => unknown>> = {
  arc: (gesture) => (gesture.kind === 'arc' ? gesture.stroke : undefined),
  draw: (gesture) => (gesture.kind === 'draw' ? gesture.stroke : undefined),
  erase: (gesture) => (gesture.kind === 'erase' ? gesture.erased : undefined),
  rub: (gesture) => (gesture.kind === 'rub' ? gesture.cuts : undefined),
  rule: (gesture) => (gesture.kind === 'rule' ? gesture.stroke : undefined),
};

/** Whether a step of a gesture changed what shows: a moving eraser that touched nothing needs no drawing again. */
export const showsChange = (before: InkGesture, after: InkGesture): boolean =>
  SHOWN_OF[after.kind](after) !== SHOWN_OF[before.kind](before);

/** Whether a gesture takes ink away, in either of the eraser's ways, rather than drawing a stroke. */
export const isErasing = (gesture: InkGesture): gesture is ErasingGesture =>
  gesture.kind === 'erase' || gesture.kind === 'rub';

const FINISHES: Readonly<Record<InkGesture['kind'], (gesture: InkGesture, history: InkHistory) => InkHistory>> = {
  arc: (gesture, history) =>
    gesture.kind === 'arc' && gesture.stroke.points.length > 0
      ? commit(history, [...history.strokes, gesture.stroke])
      : history,
  draw: (gesture, history) =>
    gesture.kind === 'draw' ? commit(history, [...history.strokes, gesture.stroke]) : history,
  erase: (gesture, history) =>
    gesture.kind === 'erase' && gesture.erased.size > 0
      ? commit(
          history,
          history.strokes.filter((stroke) => !gesture.erased.has(stroke)),
        )
      : history,
  rub: (gesture, history) => {
    const strokes = gesture.kind === 'rub' ? rubbedInk(gesture.cuts, history.strokes) : history.strokes;
    return strokes === history.strokes ? history : commit(history, strokes);
  },
  rule: (gesture, history) =>
    gesture.kind === 'rule' ? commit(history, [...history.strokes, gesture.stroke]) : history,
};

/**
 * The finger up: the stroke joins the ink, the erased strokes leave it, or the rubbed strokes give way to their pieces,
 * as one step to undo. An eraser that touched nothing, or a compass that did not turn, changes
 * nothing: no step.
 */
export const finishGesture = (gesture: InkGesture, history: InkHistory): InkHistory =>
  FINISHES[gesture.kind](gesture, history);

const VISIBLE_OF: Readonly<
  Record<InkGesture['kind'], (gesture: InkGesture, strokes: readonly Stroke[]) => readonly Stroke[]>
> = {
  arc: (_, strokes) => strokes,
  draw: (_, strokes) => strokes,
  erase: (gesture, strokes) =>
    gesture.kind === 'erase' && gesture.erased.size > 0
      ? strokes.filter((stroke) => !gesture.erased.has(stroke))
      : strokes,
  rub: (gesture, strokes) => (gesture.kind === 'rub' ? rubbedInk(gesture.cuts, strokes) : strokes),
  rule: (_, strokes) => strokes,
};

/** The strokes to show while a gesture is under way: what the eraser took is gone at once. */
export const visibleStrokes = (gesture: InkGesture | undefined, strokes: readonly Stroke[]): readonly Stroke[] =>
  gesture ? VISIBLE_OF[gesture.kind](gesture, strokes) : strokes;
