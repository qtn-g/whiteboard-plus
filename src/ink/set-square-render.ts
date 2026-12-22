import { BOARD_CENTIMETRE } from '../shared.constants';
import { drawTurnHandle, enterInstrument, fontOf, radiansOf } from './instrument-parts-render';
import { HALF_TURN, SET_SQUARE_SIZE, SET_SQUARE_STYLE } from './set-square.constants';

import type { InkPoint } from '../types/ink.types';
import type { InstrumentView } from '../types/instruments.types';
import type { SetSquare } from '../types/set-square.types';

// Draws the set square over the ink: never part of a board, its picture or a PNG.

const SIZE = SET_SQUARE_SIZE;

/** The ticks along the long edge, every 2 mm from 6 cm left of its middle to 6 cm right, the long ones every cm. */
const centimetreTicks = (): readonly { readonly x: number; readonly isLong: boolean }[] => {
  const step = BOARD_CENTIMETRE / SIZE.ticksPerCentimetre;
  const count = SIZE.centimetreReach * SIZE.ticksPerCentimetre;
  return Array.from({ length: 2 * count + 1 }, (_, index) => ({
    isLong: (index - count) % SIZE.ticksPerCentimetre === 0,
    x: (index - count) * step,
  }));
};

/** The protractor's ticks every 10° from 0° to 180°, the long ones every 30°. */
const angleTicks = (): readonly number[] =>
  Array.from({ length: HALF_TURN / SIZE.angleTickStep + 1 }, (_, index) => index * SIZE.angleTickStep);

/** A point of the protractor, at an angle from the long edge's right end, up, round its middle. */
const onArc = (degrees: number, radius: number): InkPoint => [
  radius * Math.cos(radiansOf(degrees)),
  -radius * Math.sin(radiansOf(degrees)),
];

const drawBody = (context: CanvasRenderingContext2D, scale: number): void => {
  const { halfLength } = SIZE;
  context.beginPath();
  context.moveTo(-halfLength, 0);
  context.lineTo(0, -halfLength);
  context.lineTo(halfLength, 0);
  context.closePath();
  context.fillStyle = SET_SQUARE_STYLE.body;
  context.fill();
  context.lineJoin = 'round';
  context.lineWidth = SET_SQUARE_STYLE.edgeWidth / scale;
  context.strokeStyle = SET_SQUARE_STYLE.edge;
  context.stroke();
};

/** The centimetres: ticks up from the long edge, and a figure over each long one, 0 in the middle. */
const drawCentimetres = (context: CanvasRenderingContext2D, scale: number): void => {
  context.beginPath();
  centimetreTicks().forEach(({ isLong, x }) => {
    context.moveTo(x, 0);
    context.lineTo(x, -(isLong ? SIZE.longTick : SIZE.tick));
  });
  context.lineWidth = SET_SQUARE_STYLE.tickWidth / scale;
  context.strokeStyle = SET_SQUARE_STYLE.tick;
  context.stroke();
  context.fillStyle = SET_SQUARE_STYLE.figure;
  context.font = fontOf(SET_SQUARE_STYLE.figureFont, SIZE.figureFont);
  context.textAlign = 'center';
  context.textBaseline = 'alphabetic';
  centimetreTicks()
    .filter(({ isLong }) => isLong)
    .forEach(({ x }) => {
      context.fillText(String(Math.round(Math.abs(x) / BOARD_CENTIMETRE)), x, -SIZE.figureInset);
    });
};

/** The protractor: its arc, a tick every 10°, and the angle from the nearer end of the long edge every 30°. */
const drawProtractor = (context: CanvasRenderingContext2D, scale: number): void => {
  context.beginPath();
  context.arc(0, 0, SIZE.arcRadius, Math.PI, 2 * Math.PI);
  context.lineWidth = SET_SQUARE_STYLE.lineWidth / scale;
  context.strokeStyle = SET_SQUARE_STYLE.arc;
  context.stroke();
  context.beginPath();
  angleTicks().forEach((degrees) => {
    const isLong = degrees % SIZE.angleFigureStep === 0;
    const [x, y] = onArc(degrees, SIZE.arcRadius - (isLong ? SIZE.angleLongTick : SIZE.angleTick));
    const [outerX, outerY] = onArc(degrees, SIZE.arcRadius);
    context.moveTo(x, y);
    context.lineTo(outerX, outerY);
  });
  context.strokeStyle = SET_SQUARE_STYLE.angleTick;
  context.stroke();
  context.fillStyle = SET_SQUARE_STYLE.figure;
  context.textBaseline = 'middle';
  angleTicks()
    .filter((degrees) => degrees % SIZE.angleFigureStep === 0 && degrees > 0 && degrees < HALF_TURN)
    .forEach((degrees) => {
      const [x, y] = onArc(degrees, SIZE.angleFigureRadius);
      context.fillText(`${Math.min(degrees, HALF_TURN - degrees)}°`, x, y);
    });
  context.beginPath();
  context.arc(0, 0, SIZE.pivotRadius, 0, 2 * Math.PI);
  context.lineWidth = SET_SQUARE_STYLE.handleWidth / scale;
  context.strokeStyle = SET_SQUARE_STYLE.handleStroke;
  context.stroke();
};

/** Draws the set square where it lies, as big as the zoom makes it. */
export const drawSetSquare = (context: CanvasRenderingContext2D, square: SetSquare, view: InstrumentView): void => {
  const { scale } = view.viewport;
  enterInstrument(context, { place: square, view });
  drawBody(context, scale);
  drawCentimetres(context, scale);
  drawProtractor(context, scale);
  drawTurnHandle(context, { center: [SIZE.halfLength, 0], scale });
};
