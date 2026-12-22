import { drawCompass } from './compass-render';
import { drawReading } from './instrument-parts-render';
import { drawRuler } from './ruler-render';
import { drawSetSquare } from './set-square-render';

import type { Instrument, InstrumentDrawing, InstrumentsScene, InstrumentView } from '../types/instruments.types';
import type { InstrumentName } from './instruments.constants';

// Draws the instruments over the ink: never part of a board, its picture or a PNG.

const DRAWINGS: {
  readonly [Name in InstrumentName]: (context: CanvasRenderingContext2D, drawing: InstrumentDrawing<Name>) => void;
} = {
  compass: drawCompass,
  ruler: drawRuler,
  setSquare: drawSetSquare,
};

const drawInstrument = <Name extends InstrumentName>(
  context: CanvasRenderingContext2D,
  { instrument, view }: { readonly instrument: Instrument<Name>; readonly view: InstrumentView },
): void => DRAWINGS[instrument.name](context, { place: instrument.place, view });

/** Clears the canvas and draws each instrument where it lies, the last on top, then what the one held reads. */
export const paintInstruments = (
  context: CanvasRenderingContext2D,
  { instruments, reading, ...view }: InstrumentsScene,
): void => {
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, context.canvas.width, context.canvas.height);
  instruments.forEach((instrument) => {
    drawInstrument(context, { instrument, view });
  });
  if (!reading) {
    return;
  }
  drawReading(context, { reading, view });
};
