import { distance } from './ink-geometry';
import { RULER_BODY, RULER_HANDLE } from './ruler.constants';
import { moveSetSquare, offBoard, onBoard, startSetSquareGesture } from './set-square';
import { SET_SQUARE_TOUCH } from './set-square.constants';

import type { InkPoint } from '../types/ink.types';
import type { Ruler, RulerTouch } from '../types/ruler.types';
import type { GuideEdge, SetSquareGesture, SetSquarePart } from '../types/set-square.types';

// Pure rules for the ruler: where it lies, what a finger on it does, and which edge a stroke beside it is ruled along.
// Its handle, its reach and its turning are the set square's.

/** A ruler at 0°, its middle where the pane's middle is. */
export const placeRuler = (center: InkPoint): Ruler => ({
  angle: 0,
  origin: [center[0] - (RULER_BODY.left + RULER_BODY.right) / 2, center[1] - RULER_BODY.bottom / 2],
});

const isAcross = (x: number): boolean => x >= RULER_BODY.left && x <= RULER_BODY.right;

const isBetweenLongEdges = (y: number): boolean => y >= 0 && y <= RULER_BODY.bottom;

/** The part of the ruler under a finger: its handle first, a finger wide whatever the zoom, then its body. */
export const rulerPartAt = ({ point, ruler, scale }: RulerTouch): SetSquarePart | undefined => {
  if (distance(point, onBoard(ruler, RULER_HANDLE)) <= SET_SQUARE_TOUCH.handleReach / scale) {
    return 'handle';
  }
  const [x, y] = offBoard(ruler, point);
  return isAcross(x) && isBetweenLongEdges(y) ? 'body' : undefined;
};

/**
 * The edges a stroke started here may be ruled along: its two long ones, the graduated one first; none beside one of
 * its short ends, which rule nothing, though zoomed out a finger there reaches the long ones' corners.
 */
export const rulerEdgesBeside = ({ point, ruler }: Omit<RulerTouch, 'scale'>): readonly GuideEdge[] => {
  const [x, y] = offBoard(ruler, point);
  if (isBetweenLongEdges(y) && !isAcross(x)) {
    return [];
  }
  const edgeAt = (across: number, outward: number): GuideEdge => ({
    end: onBoard(ruler, [RULER_BODY.right, across]),
    outward: onBoard({ angle: ruler.angle, origin: [0, 0] }, [0, outward]),
    start: onBoard(ruler, [RULER_BODY.left, across]),
  });
  return [edgeAt(0, -1), edgeAt(RULER_BODY.bottom, 1)];
};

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
