import { distance } from './ink-geometry';
import { RULER_SIZE } from './ruler.constants';
import { moveSetSquare, nearestEdge, onBoard, startSetSquareGesture } from './set-square';
import { SET_SQUARE_TOUCH } from './set-square.constants';

import type { InkPoint } from '../types/ink.types';
import type { Ruler, RulerTouch } from '../types/ruler.types';
import type { GuideEdge, SetSquareGesture, SetSquarePart } from '../types/set-square.types';

// Pure rules for the ruler: where it lies, what a finger on it does, and which edge a stroke beside it is ruled along.
// Its handle, its reach and its turning are the set square's.

/** Its body in its own drawing, its 0 at 0, 0: its graduated edge along the top. */
const BODY = {
  bottom: RULER_SIZE.height,
  left: -RULER_SIZE.zeroInset,
  right: RULER_SIZE.length - RULER_SIZE.zeroInset,
} as const;

/** A ruler at 0°, its middle where the pane's middle is. */
export const placeRuler = (center: InkPoint): Ruler => ({
  angle: 0,
  origin: [center[0] - (BODY.left + BODY.right) / 2, center[1] - BODY.bottom / 2],
});

/** Where its rotate handle is in its own drawing: in the middle of its right end. */
export const RULER_HANDLE: InkPoint = [BODY.right, BODY.bottom / 2];

/** A point of the board in the ruler's own drawing, its 0 at 0, 0. */
const inRuler = ({ angle, origin }: Ruler, [x, y]: InkPoint): InkPoint =>
  onBoard({ angle: -angle, origin: [0, 0] }, [x - origin[0], y - origin[1]]);

const isAcross = (x: number): boolean => x >= BODY.left && x <= BODY.right;

const isBetweenLongEdges = (y: number): boolean => y >= 0 && y <= BODY.bottom;

/** The part of the ruler under a finger: its handle first, a finger wide whatever the zoom, then its body. */
export const rulerPartAt = ({ point, ruler, scale }: RulerTouch): SetSquarePart | undefined => {
  if (distance(point, onBoard(ruler, RULER_HANDLE)) <= SET_SQUARE_TOUCH.handleReach / scale) {
    return 'handle';
  }
  const [x, y] = inRuler(ruler, point);
  return isAcross(x) && isBetweenLongEdges(y) ? 'body' : undefined;
};

/**
 * The edges a stroke started here may be ruled along: its two long ones, the graduated one first; none beside one of
 * its short ends, which rule nothing, though zoomed out a finger there reaches the long ones' corners.
 */
export const rulerEdgesBeside = ({ point, ruler }: Omit<RulerTouch, 'scale'>): readonly GuideEdge[] => {
  const [x, y] = inRuler(ruler, point);
  if (isBetweenLongEdges(y) && !isAcross(x)) {
    return [];
  }
  const edgeAt = (across: number, outward: number): GuideEdge => ({
    end: onBoard(ruler, [BODY.right, across]),
    outward: onBoard({ angle: ruler.angle, origin: [0, 0] }, [0, outward]),
    start: onBoard(ruler, [BODY.left, across]),
  });
  return [edgeAt(0, -1), edgeAt(BODY.bottom, 1)];
};

/** The long edge a stroke started here is ruled along: the nearest within reach; none otherwise. */
export const rulerEdgeNear = (touch: RulerTouch): GuideEdge | undefined => nearestEdge(rulerEdgesBeside(touch), touch);

/** A finger down on the ruler: on its handle it turns it, on its body it slides it. */
export const startRulerGesture = ({
  part,
  point,
  ruler,
}: {
  readonly part: SetSquarePart;
  readonly point: InkPoint;
  readonly ruler: Ruler;
}): SetSquareGesture => startSetSquareGesture({ part, point, square: ruler });

/** Where the ruler is as the finger moves: slid with it, or turned about its 0, landing on every 15°. */
export const moveRuler = (gesture: SetSquareGesture, point: InkPoint): Ruler => moveSetSquare(gesture, point);
