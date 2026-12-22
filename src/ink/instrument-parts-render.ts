import {
  FONT_SIZE_TOKEN,
  HALF_TURN,
  SET_SQUARE_HANDLE_ARROW,
  SET_SQUARE_STYLE,
  SET_SQUARE_TOUCH,
} from './set-square.constants';

import type { InkPoint } from '../types/ink.types';
import type { InstrumentReading, InstrumentView } from '../types/instruments.types';

// Draws what the instruments share: where they lie on the canvas, their rotate handle and their black pill.

export const fontOf = (template: string, size: number): string => template.replace(FONT_SIZE_TOKEN, String(size));

export const radiansOf = (degrees: number): number => (degrees * Math.PI) / HALF_TURN;

/** From here on, the canvas draws in an instrument's own drawing: its origin at 0, 0, turned and zoomed as it lies. */
export const enterInstrument = (
  context: CanvasRenderingContext2D,
  {
    place,
    view: { pixelRatio, viewport },
  }: {
    readonly place: { readonly origin: InkPoint; readonly angle: number };
    readonly view: InstrumentView;
  },
): void => {
  const scale = pixelRatio * viewport.scale;
  context.setTransform(scale, 0, 0, scale, pixelRatio * viewport.left, pixelRatio * viewport.top);
  context.translate(place.origin[0], place.origin[1]);
  context.rotate(radiansOf(place.angle));
};

/** A rotate handle: a white disc with a turning arrow, a finger wide at any zoom. */
export const drawTurnHandle = (
  context: CanvasRenderingContext2D,
  { center, scale }: { readonly center: InkPoint; readonly scale: number },
): void => {
  const radius = SET_SQUARE_TOUCH.handleRadius / scale;
  context.save();
  context.translate(center[0], center[1]);
  context.beginPath();
  context.arc(0, 0, radius, 0, 2 * Math.PI);
  context.fillStyle = SET_SQUARE_STYLE.handleFill;
  context.fill();
  context.lineWidth = SET_SQUARE_STYLE.handleWidth / scale;
  context.strokeStyle = SET_SQUARE_STYLE.handleStroke;
  context.stroke();
  // Three quarters of a circle and its arrowhead: "turn me".
  const { end, head, size, start, width } = SET_SQUARE_HANDLE_ARROW;
  const arrow = radius * size;
  const tip: InkPoint = [arrow * Math.cos(end * Math.PI), arrow * Math.sin(end * Math.PI)];
  context.beginPath();
  context.arc(0, 0, arrow, start * Math.PI, end * Math.PI);
  context.moveTo(tip[0] - arrow * head.long, tip[1] - arrow * head.short);
  context.lineTo(tip[0], tip[1]);
  context.lineTo(tip[0] + arrow * head.short, tip[1] - arrow * head.long);
  context.lineCap = 'round';
  context.lineWidth = width / scale;
  context.stroke();
  context.restore();
};

/** What the instrument held reads, in a black pill over its place, level whatever the turn, in CSS pixels. */
export const drawReading = (
  context: CanvasRenderingContext2D,
  {
    reading: { at, text },
    view: { pixelRatio, viewport },
  }: { readonly reading: InstrumentReading; readonly view: InstrumentView },
): void => {
  const x = viewport.left + at[0] * viewport.scale;
  const y = viewport.top + at[1] * viewport.scale;
  const { pillFont, pillFontSize, pillHeight, pillOffset, pillPadding } = SET_SQUARE_STYLE;
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  context.font = fontOf(pillFont, pillFontSize);
  const width = context.measureText(text).width + 2 * pillPadding;
  const top = y - pillOffset - pillHeight / 2;
  context.beginPath();
  context.roundRect(x - width / 2, top, width, pillHeight, pillHeight / 2);
  context.fillStyle = SET_SQUARE_STYLE.pill;
  context.fill();
  context.fillStyle = SET_SQUARE_STYLE.pillText;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(text, x, top + pillHeight / 2);
};
