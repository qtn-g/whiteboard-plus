import { startSweep, sweepPoints, turnSweep } from './compass';
import {
  ERASER_RADIUS,
  INK_COLORS,
  INK_HIGHLIGHTS,
  INK_WIDTHS,
  MIN_POINT_DISTANCE,
  TOOL_WIDTH_FACTOR,
} from './ink.constants';
import { cutStroke, distance, strokeHits } from './ink-geometry';
import { commit } from './ink-history';
import {
  carrySelection,
  clampOffset,
  moveTransform,
  resizeFactor,
  resizeRange,
  resizeTransform,
  selectByLoop,
  selectionFrame,
  transformSelection,
} from './ink-selection';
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
  InkSettings,
  InkTool,
  Stroke,
  StrokeTool,
} from '../types/ink.types';
import type { SelectionAfter, SelectionPart, SelectionStart } from '../types/ink-selection.types';
import type { GuideEdge } from '../types/set-square.types';

// Pure rules for one gesture, from the finger down to the finger up: a stroke drawn, ruled or turned with the compass,
// strokes erased, ink rubbed out, or, with "Sélection", a loop drawn round the ink, a selection moved or resized.

type ArcGesture = Extract<InkGesture, { kind: 'arc' }>;

type DrawGesture = Extract<InkGesture, { kind: 'draw' }>;

type EraseGesture = Extract<InkGesture, { kind: 'erase' }>;

type RuleGesture = Extract<InkGesture, { kind: 'rule' }>;

type RubGesture = Extract<InkGesture, { kind: 'rub' }>;

type ErasingGesture = EraseGesture | RubGesture;

type LoopGesture = Extract<InkGesture, { kind: 'loop' }>;

type MoveGesture = Extract<InkGesture, { kind: 'move' }>;

type ResizeGesture = Extract<InkGesture, { kind: 'resize' }>;

/** A move or a resize of the selected strokes. */
type SelectionGesture = MoveGesture | ResizeGesture;

/** The points a line goes on through, past those closer than `minDistance` to the last: none when none is far enough. */
const pointsAdded = (
  line: readonly InkPoint[],
  { minDistance, points }: { readonly points: readonly InkPoint[]; readonly minDistance: number },
): InkPoint[] => {
  const added: InkPoint[] = [];
  points.forEach((point) => {
    const last = added.at(-1) ?? line.at(-1);
    if (last && distance(last, point) < minDistance) {
      return;
    }
    added.push(point);
  });
  return added;
};

const extendStroke = (gesture: DrawGesture, points: readonly InkPoint[]): DrawGesture => {
  const added = pointsAdded(gesture.stroke.points, { minDistance: gesture.minDistance, points });
  if (added.length === 0) {
    return gesture;
  }
  return { ...gesture, stroke: { ...gesture.stroke, points: [...gesture.stroke.points, ...added] } };
};

const extendLoop = (gesture: LoopGesture, points: readonly InkPoint[]): LoopGesture => {
  const added = pointsAdded(gesture.points, { minDistance: gesture.minDistance, points });
  return added.length === 0 ? gesture : { ...gesture, points: [...gesture.points, ...added] };
};

/** The selection follows the finger from where it went down, its frame stopped at the edges it may not pass. */
const extendMove = (gesture: MoveGesture, points: readonly InkPoint[]): MoveGesture => {
  const last = points.at(-1);
  if (!last) {
    return gesture;
  }
  const { frame, from, limits } = gesture;
  const offset = clampOffset({ frame, limits, offset: [last[0] - from[0], last[1] - from[1]] });
  return { ...gesture, transform: moveTransform(offset) };
};

/** The selection grows or shrinks with its handle, held by the finger, about its frame's top left corner. */
const extendResize = (gesture: ResizeGesture, points: readonly InkPoint[]): ResizeGesture => {
  const last = points.at(-1);
  if (!last) {
    return gesture;
  }
  const { grip, origin, range, reach } = gesture;
  const handle: InkPoint = [last[0] - grip[0], last[1] - grip[1]];
  return { ...gesture, transform: resizeTransform(origin, resizeFactor({ handle, origin, reach }, range)) };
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

/** The colour each tool draws in: its own. */
const STROKE_COLORS: Readonly<Record<StrokeTool, (settings: InkSettings) => string>> = {
  highlighter: ({ highlight }) => INK_HIGHLIGHTS[highlight],
  pen: ({ color }) => INK_COLORS[color],
};

const startStroke = ({ point, scale, settings }: GestureStart, tool: StrokeTool): DrawGesture => ({
  kind: 'draw',
  minDistance: MIN_POINT_DISTANCE / scale,
  stroke: {
    color: STROKE_COLORS[tool](settings),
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

const isStrokeTool = (tool: InkTool): tool is StrokeTool => Object.hasOwn(TOOL_WIDTH_FACTOR, tool);

/**
 * A pen or highlighter down beside an instrument's edge: a straight line along that edge, a normal stroke once
 * done. The eraser erases, and "Sélection" draws its loop, as anywhere else.
 */
export const startRuledGesture = (start: GestureStart, edge: GuideEdge): InkGesture => {
  const { tool } = start.settings;
  if (!isStrokeTool(tool)) {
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
  move: 'pen',
  pen: 'pen',
  select: 'pen',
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
  loop: (gesture, step) => (gesture.kind === 'loop' ? extendLoop(gesture, step.points) : gesture),
  move: (gesture, step) => (gesture.kind === 'move' ? extendMove(gesture, step.points) : gesture),
  resize: (gesture, step) => (gesture.kind === 'resize' ? extendResize(gesture, step.points) : gesture),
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

/** What a finger down starts with each tool. The surface moves the view itself with "Déplacer", which has no gesture. */
const GESTURE_STARTS: Readonly<Record<InkTool, (start: GestureStart) => InkGesture>> = {
  eraser: (start) => ERASER_STARTS[start.settings.eraser](start),
  highlighter: (start) => startStroke(start, 'highlighter'),
  move: () => {
    throw new Error('"move" slides the view: it starts no gesture on the ink.');
  },
  pen: (start) => startStroke(start, 'pen'),
  select: ({ point, scale }) => ({ kind: 'loop', minDistance: MIN_POINT_DISTANCE / scale, points: [point] }),
};

/**
 * A finger down: a stroke's first point, the eraser's first touch, in the way chosen for it, or the first point of a
 * loop drawn with "Sélection".
 */
export const startGesture = (start: GestureStart): InkGesture => GESTURE_STARTS[start.settings.tool](start);

/** What a finger down on a selection starts: on its handle, a resize; inside its frame, a move. */
const SELECTION_STARTS: Readonly<Record<SelectionPart, (start: SelectionStart) => SelectionGesture>> = {
  frame: ({ limits, point, scale, selection }) => ({
    frame: selectionFrame({ scale, selection }),
    from: point,
    kind: 'move',
    limits,
    selection,
    transform: moveTransform([0, 0]),
  }),
  handle: ({ limits, point, scale, selection }) => {
    const frame = selectionFrame({ scale, selection });
    const origin: InkPoint = [frame.left, frame.top];
    const handle: InkPoint = [frame.right, frame.bottom];
    return {
      grip: [point[0] - handle[0], point[1] - handle[1]],
      kind: 'resize',
      origin,
      range: resizeRange({ limits, scale, selection }),
      reach: distance(handle, origin),
      selection,
      transform: resizeTransform(origin, 1),
    };
  },
};

/** A finger down on a selection with "Sélection": it moves the selected strokes, or resizes them by the handle. */
export const startSelectionGesture = (start: SelectionStart): InkGesture => SELECTION_STARTS[start.part](start);

/** The finger moves: the gesture as it goes on. `showsChange` says whether it needs drawing again. */
export const extendGesture = (gesture: InkGesture, step: GestureStep): InkGesture =>
  GESTURE_STEPS[gesture.kind](gesture, step);

/**
 * What of a gesture shows: its stroke, the strokes it erased, the pieces it left of the strokes it rubbed, its loop, or
 * how far it moved or resized the selection.
 */
const SHOWN_OF: Readonly<Record<InkGesture['kind'], (gesture: InkGesture) => unknown>> = {
  arc: (gesture) => (gesture.kind === 'arc' ? gesture.stroke : undefined),
  draw: (gesture) => (gesture.kind === 'draw' ? gesture.stroke : undefined),
  erase: (gesture) => (gesture.kind === 'erase' ? gesture.erased : undefined),
  loop: (gesture) => (gesture.kind === 'loop' ? gesture.points : undefined),
  move: (gesture) => (gesture.kind === 'move' ? gesture.transform : undefined),
  resize: (gesture) => (gesture.kind === 'resize' ? gesture.transform : undefined),
  rub: (gesture) => (gesture.kind === 'rub' ? gesture.cuts : undefined),
  rule: (gesture) => (gesture.kind === 'rule' ? gesture.stroke : undefined),
};

/** Whether a step of a gesture changed what shows: a moving eraser that touched nothing needs no drawing again. */
export const showsChange = (before: InkGesture, after: InkGesture): boolean =>
  SHOWN_OF[after.kind](after) !== SHOWN_OF[before.kind](before);

/** Whether a gesture takes ink away, in either of the eraser's ways, rather than drawing a stroke. */
export const isErasing = (gesture: InkGesture): gesture is ErasingGesture =>
  gesture.kind === 'erase' || gesture.kind === 'rub';

/** Whether a gesture moves or resizes the selected strokes. */
export const isSelectionGesture = (gesture: InkGesture): gesture is SelectionGesture =>
  gesture.kind === 'move' || gesture.kind === 'resize';

/** The selection moved or resized as the gesture says, committed as one step: no step when it stayed where it was. */
const finishSelection = (gesture: InkGesture, history: InkHistory): InkHistory => {
  if (!isSelectionGesture(gesture)) {
    return history;
  }
  const { strokes } = transformSelection({ selection: gesture.selection, strokes: history.strokes }, gesture.transform);
  return commit(history, strokes);
};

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
  // A loop only selects: the ink stays as it is.
  loop: (_, history) => history,
  move: finishSelection,
  resize: finishSelection,
  rub: (gesture, history) => {
    const strokes = gesture.kind === 'rub' ? rubbedInk(gesture.cuts, history.strokes) : history.strokes;
    return strokes === history.strokes ? history : commit(history, strokes);
  },
  rule: (gesture, history) =>
    gesture.kind === 'rule' ? commit(history, [...history.strokes, gesture.stroke]) : history,
};

/**
 * The finger up: the stroke joins the ink, the erased strokes leave it, the rubbed strokes give way to their pieces, or
 * the selected ones to themselves moved or resized, as one step to undo. An eraser that touched nothing, a compass that
 * did not turn, a loop, and a selection that stayed where it was change nothing: no step.
 */
export const finishGesture = (gesture: InkGesture, history: InkHistory): InkHistory =>
  FINISHES[gesture.kind](gesture, history);

/** The ink without the strokes a move or a resize takes along. */
const withoutSelected = (gesture: InkGesture, strokes: readonly Stroke[]): readonly Stroke[] => {
  if (!isSelectionGesture(gesture)) {
    return strokes;
  }
  const selected = new Set(gesture.selection);
  return strokes.filter((stroke) => !selected.has(stroke));
};

const VISIBLE_OF: Readonly<
  Record<InkGesture['kind'], (gesture: InkGesture, strokes: readonly Stroke[]) => readonly Stroke[]>
> = {
  arc: (_, strokes) => strokes,
  draw: (_, strokes) => strokes,
  erase: (gesture, strokes) =>
    gesture.kind === 'erase' && gesture.erased.size > 0
      ? strokes.filter((stroke) => !gesture.erased.has(stroke))
      : strokes,
  loop: (_, strokes) => strokes,
  move: (gesture, strokes) => withoutSelected(gesture, strokes),
  resize: (gesture, strokes) => withoutSelected(gesture, strokes),
  rub: (gesture, strokes) => (gesture.kind === 'rub' ? rubbedInk(gesture.cuts, strokes) : strokes),
  rule: (_, strokes) => strokes,
};

/**
 * The strokes to show while a gesture is under way: what the eraser took is gone at once; the selection moved or
 * resized is drawn apart, over the rest.
 */
export const visibleStrokes = (gesture: InkGesture | undefined, strokes: readonly Stroke[]): readonly Stroke[] =>
  gesture ? VISIBLE_OF[gesture.kind](gesture, strokes) : strokes;

/** What each gesture leaves selected once the finger is up. */
const SELECTED_AFTER: Readonly<
  Record<InkGesture['kind'], (gesture: InkGesture, after: SelectionAfter) => readonly Stroke[]>
> = {
  arc: (_, { selection }) => selection,
  draw: (_, { selection }) => selection,
  erase: (_, { selection }) => selection,
  loop: (gesture, { history, scale, selection }) =>
    gesture.kind === 'loop' ? selectByLoop(history.strokes, { points: gesture.points, scale }) : selection,
  move: (_, after) =>
    carrySelection({ after: after.history.strokes, before: after.before, selection: after.selection }),
  resize: (_, after) =>
    carrySelection({ after: after.history.strokes, before: after.before, selection: after.selection }),
  rub: (_, { selection }) => selection,
  rule: (_, { selection }) => selection,
};

/**
 * What is selected once a gesture is finished: what a loop or a tap took; the selected strokes where a move or a
 * resize left them; what was selected before, for any other gesture.
 */
export const selectedAfter = (gesture: InkGesture, after: SelectionAfter): readonly Stroke[] =>
  SELECTED_AFTER[gesture.kind](gesture, after);
