import { EMPTY_BOUNDS } from './ink.constants';
import { distance, shareInsideLoop, strokeBounds, strokeHits } from './ink-geometry';
import { INK_SELECTION } from './ink-selection.constants';

import type { InkBounds, InkPoint, InkSize, InkViewport, Stroke } from '../types/ink.types';
import type {
  BarPlacing,
  FactorRange,
  ScreenPlace,
  SelectionEdit,
  SelectionLoop,
  SelectionPart,
  SelectionTouch,
  SelectionTransform,
  SelectionView,
} from '../types/ink-selection.types';

// Pure rules for a selection: which strokes a loop or a tap takes, its frame, a move, a resize, their limits, a
// recolour, a copy and a removal. The selected strokes are among the ink's, by identity, in its order.

/** The strokes a closed loop takes: at least half of their length inside it, or, for a dot, its point. */
export const strokesInLoop = (strokes: readonly Stroke[], loop: readonly InkPoint[]): readonly Stroke[] =>
  strokes.filter((stroke) => shareInsideLoop(stroke.points, loop) >= INK_SELECTION.shareTaken);

/** The stroke under a finger, within `reach` of its line, its width included: the one drawn last when several are. */
export const strokeAt = (
  strokes: readonly Stroke[],
  { point, reach }: { readonly point: InkPoint; readonly reach: number },
): Stroke | undefined => strokes.findLast((stroke) => strokeHits(stroke, { points: [point], radius: reach }));

/** Whether a gesture is a tap: the finger never went farther than the eraser's reach from where it went down. */
const isTap = ({ points, scale }: SelectionLoop): boolean => {
  const [start] = points;
  return start !== undefined && points.every((point) => distance(start, point) * scale <= INK_SELECTION.tapReach);
};

/**
 * What a finger drawing with "Sélection" selects: with a tap, the stroke under it; with a loop, the strokes it takes.
 * Nothing on no ink.
 */
export const selectByLoop = (strokes: readonly Stroke[], loop: SelectionLoop): readonly Stroke[] => {
  const [start] = loop.points;
  if (!(start && isTap(loop))) {
    return strokesInLoop(strokes, loop.points);
  }
  const stroke = strokeAt(strokes, { point: start, reach: INK_SELECTION.tapReach / loop.scale });
  return stroke ? [stroke] : [];
};

/** The box round some strokes, their width included, in the ink's own units. */
export const selectionBounds = (selection: readonly Stroke[]): InkBounds =>
  selection.reduce((bounds, stroke) => {
    const box = strokeBounds(stroke);
    const half = stroke.size / 2;
    return {
      bottom: Math.max(bounds.bottom, box.bottom + half),
      left: Math.min(bounds.left, box.left - half),
      right: Math.max(bounds.right, box.right + half),
      top: Math.min(bounds.top, box.top - half),
    };
  }, EMPTY_BOUNDS);

const grow = (bounds: InkBounds, margin: number): InkBounds => ({
  bottom: bounds.bottom + margin,
  left: bounds.left - margin,
  right: bounds.right + margin,
  top: bounds.top - margin,
});

/** The frame round a selection, 8 CSS pixels off its strokes at any zoom, in the ink's own units. */
export const selectionFrame = ({ scale, selection }: SelectionView): InkBounds =>
  grow(selectionBounds(selection), INK_SELECTION.frameMargin / scale);

const isWithin = ([x, y]: InkPoint, bounds: InkBounds): boolean =>
  x >= bounds.left && x <= bounds.right && y >= bounds.top && y <= bounds.bottom;

/** The part of a selection under a finger: its handle first, a finger wide at any zoom, then inside its frame. */
export const selectionPartAt = ({ frame, point, scale }: SelectionTouch): SelectionPart | undefined => {
  if (distance(point, [frame.right, frame.bottom]) <= INK_SELECTION.handleReach / scale) {
    return 'handle';
  }
  return isWithin(point, frame) ? 'frame' : undefined;
};

const NO_LIMITS: InkBounds = { bottom: Infinity, left: -Infinity, right: Infinity, top: -Infinity };

/**
 * Where a selection's frame may go: within a page or a picture, of the content's size; on the whiteboard, which has no
 * edge, anywhere.
 */
export const selectionLimits = (content: InkSize | undefined): InkBounds =>
  content ? { bottom: content.height, left: 0, right: content.width, top: 0 } : NO_LIMITS;

/** A value kept between two bounds that hold 0: a frame already past an edge comes back in, never further out. */
const clampAround = (value: number, { max, min }: { readonly min: number; readonly max: number }): number =>
  Math.min(Math.max(0, max), Math.max(Math.min(0, min), value));

/** A move of a frame, stopped at the edges it may not pass: the strokes stop there while the finger goes on. */
export const clampOffset = ({
  frame,
  limits,
  offset: [x, y],
}: {
  readonly frame: InkBounds;
  readonly limits: InkBounds;
  readonly offset: InkPoint;
}): InkPoint => [
  clampAround(x, { max: limits.right - frame.right, min: limits.left - frame.left }),
  clampAround(y, { max: limits.bottom - frame.bottom, min: limits.top - frame.top }),
];

/** A move by an offset, in the ink's own units. */
export const moveTransform = (offset: InkPoint): SelectionTransform => ({ factor: 1, offset, origin: [0, 0] });

/** Whether a transform leaves every point where it was. */
const isIdentity = ({ factor, offset }: SelectionTransform): boolean =>
  factor === 1 && offset[0] === 0 && offset[1] === 0;

/** A point scaled about the transform's origin, then slid by its offset. */
export const transformPoint = ({ factor, offset, origin }: SelectionTransform, [x, y]: InkPoint): InkPoint => [
  origin[0] + (x - origin[0]) * factor + offset[0],
  origin[1] + (y - origin[1]) * factor + offset[1],
];

/** A stroke moved or resized: a new stroke, its width scaled with it, as strokes never change. */
const transformStroke = (stroke: Stroke, transform: SelectionTransform): Stroke => ({
  ...stroke,
  points: stroke.points.map((point) => transformPoint(transform, point)),
  size: stroke.size * transform.factor,
});

/**
 * Each selected stroke replaced in the ink by what an edit makes of it, in its place, the others kept as they are:
 * the same ink when nothing is selected.
 */
const replaceSelection = (current: SelectionEdit, edit: (stroke: Stroke) => Stroke): SelectionEdit => {
  const selected = new Set(current.selection);
  if (!current.strokes.some((stroke) => selected.has(stroke))) {
    return current;
  }
  const pairs = current.strokes.map((stroke) => [stroke, selected.has(stroke) ? edit(stroke) : stroke] as const);
  return {
    selection: pairs.filter(([stroke]) => selected.has(stroke)).map(([, edited]) => edited),
    strokes: pairs.map(([, edited]) => edited),
  };
};

/** The selected strokes moved or resized, in their places in the ink: the same ink for no change. */
export const transformSelection = (edit: SelectionEdit, transform: SelectionTransform): SelectionEdit =>
  isIdentity(transform) ? edit : replaceSelection(edit, (stroke) => transformStroke(stroke, transform));

/** A resize by a factor about a corner, the frame's top left one. */
export const resizeTransform = (origin: InkPoint, factor: number): SelectionTransform => ({
  factor,
  offset: [0, 0],
  origin,
});

/**
 * How much a selection grows or shrinks as its handle is dragged: the handle's distance from the frame's top left
 * corner over its distance when the finger went down, within its range.
 */
export const resizeFactor = (
  { handle, origin, reach }: { readonly handle: InkPoint; readonly origin: InkPoint; readonly reach: number },
  { max, min }: FactorRange,
): number => Math.min(max, Math.max(min, distance(handle, origin) / reach));

/** The largest factor that keeps the strokes' far edge, scaled about the frame's corner, short of a limit. */
const factorUpTo = ({
  corner,
  edge,
  limit,
}: {
  readonly corner: number;
  readonly edge: number;
  readonly limit: number;
}): number => (limit === Infinity ? Infinity : (limit - corner) / (edge - corner));

/**
 * How far a selection may be resized about its frame's top left corner: shrunk until the frame's longer side is 32 CSS
 * pixels, the handle still within the finger's reach (not at all when it is smaller already); enlarged until the frame
 * meets the edges a move stops at (not at all when it is past them already).
 */
export const resizeRange = ({
  limits,
  scale,
  selection,
}: SelectionView & { readonly limits: InkBounds }): FactorRange => {
  const bounds = selectionBounds(selection);
  const margin = INK_SELECTION.frameMargin / scale;
  const corner = { left: bounds.left - margin, top: bounds.top - margin };
  const longer = Math.max(bounds.right - bounds.left, bounds.bottom - bounds.top);
  const smallest = (INK_SELECTION.minFrameSide / scale - 2 * margin) / longer;
  const largest = Math.min(
    factorUpTo({ corner: corner.left, edge: bounds.right, limit: limits.right - margin }),
    factorUpTo({ corner: corner.top, edge: bounds.bottom, limit: limits.bottom - margin }),
  );
  return { max: Math.max(1, largest), min: Math.min(1, smallest) };
};

/**
 * The selected strokes in another colour, their tool and width kept: a highlighter's stays see-through. The same ink
 * when they all have that colour already.
 */
export const recolorSelection = (current: SelectionEdit, color: string): SelectionEdit =>
  current.selection.every((stroke) => stroke.color === color)
    ? current
    : replaceSelection(current, (stroke) => ({ ...stroke, color }));

/** Where a copy lands: 32 CSS pixels lower and to the right at the zoom now, stopped at the edges a move stops at. */
export const copyOffset = ({
  frame,
  limits,
  scale,
}: {
  readonly frame: InkBounds;
  readonly limits: InkBounds;
  readonly scale: number;
}): InkPoint => {
  const step = INK_SELECTION.copyOffset / scale;
  return clampOffset({ frame, limits, offset: [step, step] });
};

/** A copy of the selected strokes over the ink, moved by the offset: the copy is the selection, the originals stay. */
export const copySelection = ({ selection, strokes }: SelectionEdit, offset: InkPoint): SelectionEdit => {
  const transform = moveTransform(offset);
  const copies = selection.map((stroke) => transformStroke(stroke, transform));
  return { selection: copies, strokes: [...strokes, ...copies] };
};

/** The ink without the selected strokes: nothing is selected any more. */
export const removeSelection = ({ selection, strokes }: SelectionEdit): SelectionEdit => {
  const selected = new Set(selection);
  return { selection: [], strokes: strokes.filter((stroke) => !selected.has(stroke)) };
};

/**
 * The selected strokes found again after a step that replaced each in its place, as a move, a resize or a recolour
 * does: the strokes now where they were before.
 */
export const carrySelection = ({
  after,
  before,
  selection,
}: {
  readonly before: readonly Stroke[];
  readonly after: readonly Stroke[];
  readonly selection: readonly Stroke[];
}): readonly Stroke[] => {
  const selected = new Set(selection);
  return after.filter((_, index) => {
    const was = before[index];
    return was !== undefined && selected.has(was);
  });
};

/** A place kept between two edges: at the first one when what is placed is longer than the room between them. */
const keepBetween = (
  place: number,
  { from, size, to }: { readonly from: number; readonly to: number; readonly size: number },
): number => Math.max(from, Math.min(place, to - size));

/**
 * Where the selection's bar goes, in CSS pixels: centred above its frame; under it, clear of the handle, where there
 * is no room above; inside it, at its top, where there is none under it either. Never out of the room it has: level
 * with a worksheet's page buttons, it goes between them, or, too wide for that, right under or over them.
 */
export const barPlace = ({ bar, frame, room, sides }: BarPlacing): ScreenPlace => {
  const above = frame.top - INK_SELECTION.barGap - bar.height;
  const below = frame.bottom + INK_SELECTION.barGap + INK_SELECTION.handleSize / 2;
  const inside = keepBetween(frame.top + INK_SELECTION.barGap, { from: room.top, size: bar.height, to: room.bottom });
  const isBeside = (top: number): boolean => top < sides.bottom && top + bar.height > sides.top;
  const isFree = (top: number): boolean =>
    top >= room.top && top + bar.height <= room.bottom && (!isBeside(top) || bar.width <= sides.right - sides.left);
  const top = [above, below, inside, sides.bottom, sides.top - bar.height].find(isFree) ?? inside;
  const { left, right } = isBeside(top) ? sides : room;
  return {
    left: keepBetween((frame.left + frame.right - bar.width) / 2, { from: left, size: bar.width, to: right }),
    top,
  };
};

/** A transform's points as the view shows them: a viewport that draws the strokes where the transform puts them. */
export const transformViewport = (
  viewport: InkViewport,
  { factor, offset, origin }: SelectionTransform,
): InkViewport => ({
  left: viewport.left + (origin[0] * (1 - factor) + offset[0]) * viewport.scale,
  scale: viewport.scale * factor,
  top: viewport.top + (origin[1] * (1 - factor) + offset[1]) * viewport.scale,
});

/**
 * The selection's frame on the screen, in CSS pixels from the surface's top left corner: 8 pixels round its strokes,
 * where a move or a resize under way has taken them.
 */
export const selectionOnScreen = ({
  selection,
  transform,
  viewport,
}: {
  readonly selection: readonly Stroke[];
  readonly transform: SelectionTransform | undefined;
  readonly viewport: InkViewport;
}): InkBounds => {
  const bounds = selectionBounds(selection);
  const seen = transform ? transformViewport(viewport, transform) : viewport;
  return grow(
    {
      bottom: bounds.bottom * seen.scale + seen.top,
      left: bounds.left * seen.scale + seen.left,
      right: bounds.right * seen.scale + seen.left,
      top: bounds.top * seen.scale + seen.top,
    },
    INK_SELECTION.frameMargin,
  );
};
