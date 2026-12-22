import { COMPASS_GRIP_ICON } from '../icons/canvas-icons';
import { CANVAS_ICON_BOX } from '../icons/canvas-icons.constants';
import { gripOffsets } from './compass';
import { COMPASS_STYLE } from './compass.constants';
import { enterInstrument, radiansOf } from './instrument-parts-render';

import type { CompassGrip } from '../types/compass.types';
import type { InstrumentDrawing } from '../types/instruments.types';

// Draws the compass over the ink, seen from above: never part of a board, its picture or a PNG. Its opening grows with
// the zoom; its arm, its marks and its grips are as big on the screen at any zoom, drawn here in CSS pixels.

const STYLE = COMPASS_STYLE;

/** The arm from the point to the pencil, and the thin line that carries the grips. */
const drawArm = (
  context: CanvasRenderingContext2D,
  { from, opening, to }: { readonly from: number; readonly opening: number; readonly to: number },
): void => {
  context.beginPath();
  context.moveTo(from, 0);
  context.lineTo(to, 0);
  context.lineWidth = STYLE.armEdgeWidth;
  context.strokeStyle = STYLE.armEdge;
  context.stroke();
  context.beginPath();
  context.roundRect(0, -STYLE.armWidth / 2, opening, STYLE.armWidth, STYLE.armWidth / 2);
  context.fillStyle = STYLE.arm;
  context.fill();
  context.stroke();
};

/** The point, a black cross, and the pencil's tip, a black dot on the circle it will draw, each edged in white. */
const drawMarks = (context: CanvasRenderingContext2D, opening: number): void => {
  const reach = STYLE.pointReach;
  context.lineCap = 'round';
  context.beginPath();
  context.moveTo(-reach, 0);
  context.lineTo(reach, 0);
  context.moveTo(0, -reach);
  context.lineTo(0, reach);
  context.lineWidth = STYLE.pointWidth + 2 * STYLE.markHaloWidth;
  context.strokeStyle = STYLE.markHalo;
  context.stroke();
  context.lineWidth = STYLE.pointWidth;
  context.strokeStyle = STYLE.mark;
  context.stroke();
  context.beginPath();
  context.arc(opening, 0, STYLE.tipRadius, 0, 2 * Math.PI);
  context.lineWidth = 2 * STYLE.markHaloWidth;
  context.strokeStyle = STYLE.markHalo;
  context.stroke();
  context.fillStyle = STYLE.mark;
  context.fill();
};

/** A grip with its picture: the double arrow lies along the arm, the others stay upright, whatever its turn. */
const drawGrip = (
  context: CanvasRenderingContext2D,
  { angle, grip, offset }: { readonly angle: number; readonly grip: CompassGrip; readonly offset: number },
): void => {
  context.save();
  context.translate(offset, 0);
  context.beginPath();
  context.arc(0, 0, STYLE.gripRadius, 0, 2 * Math.PI);
  context.fillStyle = STYLE.gripFill[grip];
  context.fill();
  context.lineWidth = STYLE.gripStrokeWidth;
  context.strokeStyle = STYLE.gripStroke;
  context.stroke();
  context.rotate(grip === 'open' ? 0 : -radiansOf(angle));
  const scale = STYLE.gripIconSize / CANVAS_ICON_BOX;
  context.scale(scale, scale);
  context.translate(-CANVAS_ICON_BOX / 2, -CANVAS_ICON_BOX / 2);
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.lineWidth = STYLE.gripIconWidth;
  context.strokeStyle = STYLE.gripIcon[grip];
  COMPASS_GRIP_ICON[grip].forEach((path) => {
    context.stroke(new Path2D(path));
  });
  context.restore();
};

/** Draws the compass where it lies, its opening as big as the zoom makes it. */
export const drawCompass = (
  context: CanvasRenderingContext2D,
  { place: compass, view }: InstrumentDrawing<'compass'>,
): void => {
  const { scale } = view.viewport;
  const { draw, move, open } = gripOffsets(compass, scale);
  const opening = compass.opening * scale;
  enterInstrument(context, { place: compass, view });
  context.scale(1 / scale, 1 / scale);
  drawArm(context, { from: move * scale, opening, to: open * scale });
  drawMarks(context, opening);
  drawGrip(context, { angle: compass.angle, grip: 'move', offset: move * scale });
  drawGrip(context, { angle: compass.angle, grip: 'draw', offset: draw * scale });
  drawGrip(context, { angle: compass.angle, grip: 'open', offset: open * scale });
};
