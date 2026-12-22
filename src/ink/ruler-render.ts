import { BOARD_CENTIMETRE } from '../shared.constants';
import { drawTurnHandle, enterInstrument, fontOf } from './instrument-parts-render';
import { RULER_HANDLE } from './ruler';
import { RULER_SIZE } from './ruler.constants';
import { SET_SQUARE_STYLE } from './set-square.constants';

import type { InstrumentView } from '../types/instruments.types';
import type { Ruler } from '../types/ruler.types';

// Draws the ruler over the ink, in the set square's look: never part of a board, its picture or a PNG.

const SIZE = RULER_SIZE;

/** The ticks along the graduated edge, every 2 mm from 0 to 20 cm, the long ones every cm. */
const centimetreTicks = (): readonly { readonly x: number; readonly isLong: boolean }[] =>
  Array.from({ length: SIZE.centimetreReach * SIZE.ticksPerCentimetre + 1 }, (_, index) => ({
    isLong: index % SIZE.ticksPerCentimetre === 0,
    x: (index * BOARD_CENTIMETRE) / SIZE.ticksPerCentimetre,
  }));

const drawBody = (context: CanvasRenderingContext2D, scale: number): void => {
  context.beginPath();
  context.rect(-SIZE.zeroInset, 0, SIZE.length, SIZE.height);
  context.fillStyle = SET_SQUARE_STYLE.body;
  context.fill();
  context.lineJoin = 'round';
  context.lineWidth = SET_SQUARE_STYLE.edgeWidth / scale;
  context.strokeStyle = SET_SQUARE_STYLE.edge;
  context.stroke();
};

/** The centimetres: ticks down from the graduated edge, and a figure under each long one, 0 at the start. */
const drawCentimetres = (context: CanvasRenderingContext2D, scale: number): void => {
  const ticks = centimetreTicks();
  context.beginPath();
  ticks.forEach(({ isLong, x }) => {
    context.moveTo(x, 0);
    context.lineTo(x, isLong ? SIZE.longTick : SIZE.tick);
  });
  context.lineWidth = SET_SQUARE_STYLE.tickWidth / scale;
  context.strokeStyle = SET_SQUARE_STYLE.tick;
  context.stroke();
  context.fillStyle = SET_SQUARE_STYLE.figure;
  context.font = fontOf(SET_SQUARE_STYLE.figureFont, SIZE.figureFont);
  context.textAlign = 'center';
  context.textBaseline = 'alphabetic';
  ticks
    .filter(({ isLong }) => isLong)
    .forEach(({ x }, centimetre) => {
      context.fillText(String(centimetre), x, SIZE.figureInset);
    });
};

/** The small circle round the 0, on the edge: what the ruler turns about. */
const drawPivot = (context: CanvasRenderingContext2D, scale: number): void => {
  context.beginPath();
  context.arc(0, 0, SIZE.pivotRadius, 0, 2 * Math.PI);
  context.lineWidth = SET_SQUARE_STYLE.handleWidth / scale;
  context.strokeStyle = SET_SQUARE_STYLE.handleStroke;
  context.stroke();
};

/** Draws the ruler where it lies, as big as the zoom makes it. */
export const drawRuler = (context: CanvasRenderingContext2D, ruler: Ruler, view: InstrumentView): void => {
  const { scale } = view.viewport;
  enterInstrument(context, { place: ruler, view });
  drawBody(context, scale);
  drawCentimetres(context, scale);
  drawPivot(context, scale);
  drawTurnHandle(context, { center: RULER_HANDLE, scale });
};
