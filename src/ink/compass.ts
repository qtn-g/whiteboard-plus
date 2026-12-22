import { BOARD_CENTIMETRE } from '../shared.constants';
import { COMPASS_ARC, COMPASS_OPENING, COMPASS_TOUCH } from './compass.constants';
import { distance } from './ink-geometry';
import { bearing, normalizeAngle, offBoard, onBoard } from './set-square';
import { FULL_TURN, HALF_TURN } from './set-square.constants';

import type {
  Compass,
  CompassGesture,
  CompassGrip,
  CompassPart,
  CompassSweep,
  CompassTouch,
} from '../types/compass.types';
import type { InkPoint } from '../types/ink.types';

// Pure rules for the compass: where it lies, what a finger on it does, and the arc it draws as it turns.

const clamp = (value: number, { max, min }: { readonly min: number; readonly max: number }): number =>
  Math.min(max, Math.max(min, value));

/** A compass open to 5 cm, its point where the pane's middle is, its pencil to the right. */
export const placeCompass = (center: InkPoint): Compass => ({
  angle: 0,
  opening: COMPASS_OPENING.initial,
  origin: center,
});

/** The tip of its pencil on the board. */
export const pencilTip = (compass: Compass): InkPoint => onBoard(compass, [compass.opening, 0]);

/** How far along the arm's line each grip's centre is from the point, in the ink's own units. */
export const gripOffsets = ({ opening }: Compass, scale: number): Readonly<Record<CompassGrip, number>> => {
  const { draw, move, open } = COMPASS_TOUCH.gripOffset;
  return { draw: opening + draw / scale, move: move / scale, open: opening + open / scale };
};

/** Where its three grips' centres are on the board: as far from its point and its pencil on the screen at any zoom. */
export const compassGrips = (compass: Compass, scale: number): Readonly<Record<CompassGrip, InkPoint>> => {
  const { draw, move, open } = gripOffsets(compass, scale);
  return { draw: onBoard(compass, [draw, 0]), move: onBoard(compass, [move, 0]), open: onBoard(compass, [open, 0]) };
};

const GRIP_ORDER: readonly CompassGrip[] = ['draw', 'move', 'open'];

/** The part of the compass under a finger: a grip first, then the arm, from its first grip to its last. */
export const compassPartAt = ({ compass, point, scale }: CompassTouch): CompassPart | undefined => {
  const grips = compassGrips(compass, scale);
  const grip = GRIP_ORDER.find((each) => distance(point, grips[each]) <= COMPASS_TOUCH.gripReach / scale);
  if (grip) {
    return grip;
  }
  const { move, open } = gripOffsets(compass, scale);
  const [along, across] = offBoard(compass, point);
  const isOnArm = along >= move && along <= open && Math.abs(across) <= COMPASS_TOUCH.armReach / scale;
  return isOnArm ? 'arm' : undefined;
};

const GESTURE_OF: Readonly<Record<CompassPart, CompassGesture['kind']>> = {
  arm: 'slide',
  draw: 'draw',
  move: 'slide',
  open: 'open',
};

/** A finger down on the compass: what it does with it, by the part it landed on. */
export const startCompassGesture = ({
  compass,
  part,
  point,
  scale,
}: CompassTouch & { readonly part: CompassPart }): CompassGesture => ({
  from: point,
  kind: GESTURE_OF[part],
  scale,
  start: compass,
});

/** Whether a finger is too near the point for its direction from it to mean anything. */
const isOnPoint = ({ compass, point, scale }: CompassTouch): boolean =>
  distance(point, compass.origin) < COMPASS_TOUCH.pointReach / scale;

/** An opening near a half centimetre lands on it; others stay as they are, from 1 cm to 20 cm. */
const snapOpening = (opening: number, scale: number): number => {
  const nearest = Math.round(opening / COMPASS_OPENING.step) * COMPASS_OPENING.step;
  const isNear = Math.abs(opening - nearest) <= COMPASS_OPENING.stepReach / scale;
  return clamp(isNear ? nearest : opening, COMPASS_OPENING);
};

const MOVES: Readonly<
  Record<CompassGesture['kind'], (gesture: CompassGesture, point: InkPoint) => Compass | undefined>
> = {
  // The stroke it draws turns it: see `turnSweep`.
  draw: () => undefined,
  // The pencil follows the finger from where it was taken: as much nearer or farther, and as much round.
  open: ({ from, scale, start }, point) =>
    isOnPoint({ compass: start, point, scale })
      ? undefined
      : {
          ...start,
          angle: normalizeAngle(start.angle + bearing(start.origin, point) - bearing(start.origin, from)),
          opening: snapOpening(start.opening + distance(start.origin, point) - distance(start.origin, from), scale),
        },
  slide: ({ from, start }, point) => ({
    ...start,
    origin: [start.origin[0] + point[0] - from[0], start.origin[1] + point[1] - from[1]],
  }),
};

/** Where the compass is as the finger moves: slid or opened with it; nothing while the finger is on its point. */
export const moveCompass = (gesture: CompassGesture, point: InkPoint): Compass | undefined =>
  MOVES[gesture.kind](gesture, point);

/** The opening in centimetres, to the millimetre, as a language writes it: "5 cm", "5,3 cm". */
export const openingText = (opening: number, locale: string): string =>
  new Intl.NumberFormat(locale, { maximumFractionDigits: 1, style: 'unit', unit: 'centimeter' }).format(
    opening / BOARD_CENTIMETRE,
  );

/** The compass about to draw, a finger down on its pencil's grip: the pencil keeps its place under the finger. */
export const startSweep = ({ compass, point, scale }: CompassTouch): CompassSweep => ({
  bearing: bearing(compass.origin, point),
  begin: compass.angle,
  compass,
  from: compass.angle,
  scale,
  turned: 0,
});

/**
 * The compass turned by as much as the finger went round its point, whatever its distance: the same sweep while the
 * finger is too near the point to say. A full turn is the most it draws, either way.
 */
export const turnSweep = (sweep: CompassSweep, point: InkPoint): CompassSweep => {
  const { compass, scale } = sweep;
  if (isOnPoint({ compass, point, scale })) {
    return sweep;
  }
  const next = bearing(compass.origin, point);
  const turned = sweep.turned + normalizeAngle(next - sweep.bearing);
  const kept = clamp(turned, { max: FULL_TURN, min: -FULL_TURN });
  return {
    ...sweep,
    bearing: next,
    compass: { ...compass, angle: normalizeAngle(sweep.from + turned) },
    from: sweep.from + turned - kept,
    turned: kept,
  };
};

const lengthOf = (degrees: number, opening: number): number => (Math.abs(degrees) * Math.PI * opening) / HALF_TURN;

/** The arc's start and how far round it goes: from 350° on, a whole circle from where the pencil began. */
const arcOf = ({ begin, from, turned }: CompassSweep): { readonly start: number; readonly turn: number } =>
  Math.abs(turned) >= COMPASS_ARC.closingTurn
    ? { start: begin, turn: Math.sign(turned) * FULL_TURN }
    : { start: from, turn: turned };

/**
 * The points of the arc drawn so far, all at the opening's distance from the point: none while the finger has not
 * turned it. Zoomed out, they are no farther apart than at 100 %: the circle is round when the view comes back.
 */
export const sweepPoints = (sweep: CompassSweep): readonly InkPoint[] => {
  const { compass, scale } = sweep;
  const { start, turn } = arcOf(sweep);
  const length = lengthOf(turn, compass.opening);
  if (length < COMPASS_ARC.minLength / scale) {
    return [];
  }
  const count = Math.max(COMPASS_ARC.minSegments, Math.ceil((length * Math.max(1, scale)) / COMPASS_ARC.pointSpacing));
  const points = Array.from({ length: count + 1 }, (_, index) =>
    pencilTip({ ...compass, angle: start + (turn * index) / count }),
  );
  // Closed, it ends on its very first point: no gap, however the angles round.
  return Math.abs(turn) === FULL_TURN ? [...points.slice(0, -1), ...points.slice(0, 1)] : points;
};
