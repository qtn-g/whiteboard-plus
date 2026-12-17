import { BOARD_CENTIMETRE } from '../shared.constants';
import { normalizeAngle, setSquareCorners } from './set-square';
import {
  FONT_SIZE_TOKEN,
  HALF_TURN,
  SET_SQUARE_HANDLE_ARROW,
  SET_SQUARE_SIZE,
  SET_SQUARE_STYLE,
  SET_SQUARE_TOUCH,
} from './set-square.constants';

import type { InkPoint } from '../types/ink.types';
import type { SetSquareScene } from '../types/set-square.types';

// Draws the set square over the ink: never part of a board, its picture or a PNG.

const SIZE = SET_SQUARE_SIZE;

const fontOf = (template: string, size: number): string => template.replace(FONT_SIZE_TOKEN, String(size));

/** The ticks along the long edge, every 2 mm from 6 cm left of its middle to 6 cm right, the long ones every cm. */
const centimetreTicks = (): readonly { readonly x: number; readonly isLong: boolean }[] => {
  const step = BOARD_CENTIMETRE / SIZE.ticksPerCentimetre;
  const count = SIZE.centimetreReach * SIZE.ticksPerCentimetre;
  return Array.from({ length: 2 * count + 1 }, (_, index) => ({
    isLong: (index - count) % SIZE.ticksPerCentimetre === 0,
    x: (index - count) * step,
  }));
};

const radiansOf = (degrees: number): number => (degrees * Math.PI) / HALF_TURN;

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

/** The rotate handle, on the long edge's right end: a white disc with a turning arrow, a finger wide at any zoom. */
const drawHandle = (context: CanvasRenderingContext2D, scale: number): void => {
  const radius = SET_SQUARE_TOUCH.handleRadius / scale;
  context.save();
  context.translate(SIZE.halfLength, 0);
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

/** While it turns, its angle in a black pill above its right angle, level whatever the turn, in CSS pixels. */
const drawAngle = (context: CanvasRenderingContext2D, scene: SetSquareScene): void => {
  const { pixelRatio, square, viewport } = scene;
  const [, , apex] = setSquareCorners(square);
  const x = (viewport.left + apex[0] * viewport.scale) * pixelRatio;
  const y = (viewport.top + apex[1] * viewport.scale) * pixelRatio;
  const text = `${Math.round(Math.abs(normalizeAngle(square.angle)))}°`;
  const { pillFont, pillFontSize, pillHeight, pillOffset, pillPadding } = SET_SQUARE_STYLE;
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  context.font = fontOf(pillFont, pillFontSize);
  const width = context.measureText(text).width + 2 * pillPadding;
  const [left, top] = [x / pixelRatio - width / 2, y / pixelRatio - pillOffset - pillHeight / 2];
  context.beginPath();
  context.roundRect(left, top, width, pillHeight, pillHeight / 2);
  context.fillStyle = SET_SQUARE_STYLE.pill;
  context.fill();
  context.fillStyle = SET_SQUARE_STYLE.pillText;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(text, x / pixelRatio, top + pillHeight / 2);
};

/**
 * Clears the canvas and draws the set square where it lies, as big as the zoom makes it, and its angle while it turns.
 */
export const paintSetSquare = (context: CanvasRenderingContext2D, scene: SetSquareScene | undefined): void => {
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, context.canvas.width, context.canvas.height);
  if (!scene) {
    return;
  }
  const { pixelRatio, square, viewport } = scene;
  const scale = pixelRatio * viewport.scale;
  context.setTransform(scale, 0, 0, scale, pixelRatio * viewport.left, pixelRatio * viewport.top);
  context.translate(square.origin[0], square.origin[1]);
  context.rotate(radiansOf(square.angle));
  drawBody(context, viewport.scale);
  drawCentimetres(context, viewport.scale);
  drawProtractor(context, viewport.scale);
  drawHandle(context, viewport.scale);
  if (scene.isTurning) {
    drawAngle(context, scene);
  }
};
