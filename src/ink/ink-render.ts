import { boardPart, boardPictureFrame } from './board-picture';
import {
  BOARD_PAPER_COLOR,
  PAPER_BAND_COLOR,
  PAPER_DOT,
  PAPER_TONES,
  STROKE_OPACITY,
  THUMBNAIL_SIZE,
} from './ink.constants';
import { fitContain, IDENTITY_VIEWPORT, outlinePath, strokeOutline } from './ink-geometry';
import { paperMarks } from './ink-paper';
import { INK_SELECTION_LINE } from './ink-selection.constants';

import type {
  InkBackground,
  InkPaper,
  InkPoint,
  InkScene,
  InkViewport,
  PaperDots,
  PaperView,
  Stroke,
} from '../types/ink.types';

// A finished stroke never changes: its path is drawn once, in the ink's own units, whatever the viewport.
const paths = new WeakMap<Stroke, Path2D>();

const pathOf = (stroke: Stroke): Path2D => {
  const cached = paths.get(stroke);
  if (cached) {
    return cached;
  }
  const path = new Path2D(outlinePath(strokeOutline(stroke)));
  paths.set(stroke, path);
  return path;
};

const paintPath = (context: CanvasRenderingContext2D, { path, stroke }: { path: Path2D; stroke: Stroke }): void => {
  context.globalAlpha = STROKE_OPACITY[stroke.tool];
  context.fillStyle = stroke.color;
  context.fill(path);
  context.globalAlpha = 1;
};

const clearCanvas = (context: CanvasRenderingContext2D): void => {
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, context.canvas.width, context.canvas.height);
};

/** Every dot that shows, as one path: there may be thousands, zoomed out on a big board. */
const drawDots = (
  context: CanvasRenderingContext2D,
  { dots, pixelRatio }: { readonly dots: PaperDots; readonly pixelRatio: number },
): void => {
  const { height, width } = context.canvas;
  const step = dots.step * pixelRatio;
  const radius = PAPER_DOT.radius * pixelRatio;
  const columns = Array.from(
    { length: Math.ceil(width / step) + 1 },
    (_, index) => (dots.left + index * dots.step) * pixelRatio,
  );
  const rows = Array.from(
    { length: Math.ceil(height / step) + 1 },
    (_, index) => (dots.top + index * dots.step) * pixelRatio,
  );
  context.beginPath();
  rows.forEach((y) => {
    columns.forEach((x) => {
      context.moveTo(x + radius, y);
      context.arc(x, y, radius, 0, 2 * Math.PI);
    });
  });
  context.fillStyle = PAPER_DOT.color;
  context.fill();
};

/**
 * Draws a page's pattern, without clearing the canvas first. Each line falls on a whole pixel of the canvas, and is as
 * thick as its tone says in those pixels, at any zoom: a line on the board stays a hairline zoomed in.
 */
const drawPaper = (
  context: CanvasRenderingContext2D,
  { pixelRatio, ...view }: PaperView & { pixelRatio: number },
): void => {
  const marks = paperMarks(view);
  const { height, width } = context.canvas;
  const pixel = (position: number): number => Math.round(position * pixelRatio);
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.fillStyle = PAPER_BAND_COLOR;
  marks.bands.forEach(({ from, to }) => {
    context.fillRect(0, pixel(from), width, pixel(to) - pixel(from));
  });
  marks.rows.forEach(({ position, tone }) => {
    context.fillStyle = PAPER_TONES[tone].color;
    context.fillRect(0, pixel(position), width, PAPER_TONES[tone].thickness);
  });
  marks.columns.forEach(({ position, tone }) => {
    context.fillStyle = PAPER_TONES[tone].color;
    context.fillRect(pixel(position), 0, PAPER_TONES[tone].thickness, height);
  });
  if (marks.dots) {
    drawDots(context, { dots: marks.dots, pixelRatio });
  }
};

/** Clears the canvas and draws a page's pattern on it, seen through the viewport. */
export const paintPaper = (context: CanvasRenderingContext2D, view: PaperView & { pixelRatio: number }): void => {
  clearCanvas(context);
  drawPaper(context, view);
};

/** Draws a scene over what the canvas holds: the background, then the strokes, in the viewport. */
const drawScene = (context: CanvasRenderingContext2D, scene: InkScene): void => {
  const { pixelRatio, viewport } = scene;
  const scale = pixelRatio * viewport.scale;
  context.setTransform(scale, 0, 0, scale, pixelRatio * viewport.left, pixelRatio * viewport.top);
  if (scene.background) {
    const { image, size } = scene.background;
    context.drawImage(image, 0, 0, size.width, size.height);
  }
  scene.strokes.forEach((stroke) => {
    paintPath(context, { path: pathOf(stroke), stroke });
  });
};

/** Clears the canvas and draws a scene: the background, then the strokes, in the viewport. */
export const paintScene = (context: CanvasRenderingContext2D, scene: InkScene): void => {
  clearCanvas(context);
  drawScene(context, scene);
};

/**
 * The strokes a scene adds over one already painted, when that is all that changed: none when anything else did, and the
 * scene must be painted whole.
 */
export const strokesAdded = (painted: InkScene, scene: InkScene): readonly Stroke[] | undefined => {
  const isSameView =
    painted.background === scene.background &&
    painted.pixelRatio === scene.pixelRatio &&
    painted.viewport === scene.viewport;
  const isLonger = scene.strokes.length > painted.strokes.length;
  return isSameView && isLonger && painted.strokes.every((stroke, index) => stroke === scene.strokes[index])
    ? scene.strokes.slice(painted.strokes.length)
    : undefined;
};

/**
 * Paints a scene on a canvas that shows another: a stroke just finished is drawn over the others, which stay as they
 * are, so lifting the finger costs the same on a full board as on an empty one.
 */
export const updateScene = (
  context: CanvasRenderingContext2D,
  { painted, scene }: { readonly painted: InkScene | undefined; readonly scene: InkScene },
): void => {
  const added = painted && strokesAdded(painted, scene);
  if (added) {
    drawScene(context, { ...scene, background: undefined, strokes: added });
    return;
  }
  paintScene(context, scene);
};

/** Draws a stroke still under way: its outline changes with each point, so it is not kept. */
export const paintLiveStroke = (context: CanvasRenderingContext2D, scene: InkScene & { live: Stroke }): void => {
  paintScene(context, { ...scene, strokes: [] });
  paintPath(context, { path: new Path2D(outlinePath(strokeOutline(scene.live))), stroke: scene.live });
};

/**
 * Clears the canvas and draws the loop a finger draws with "Sélection": a dashed line, dark on a white edge, in CSS
 * pixels at any zoom, so it reads on paper, a slide or a camera's picture. It is no ink: nothing keeps it.
 */
export const paintLoop = (
  context: CanvasRenderingContext2D,
  {
    pixelRatio,
    points,
    viewport,
  }: { readonly points: readonly InkPoint[]; readonly viewport: InkViewport; readonly pixelRatio: number },
): void => {
  clearCanvas(context);
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  context.beginPath();
  points.forEach(([x, y]) => {
    context.lineTo(x * viewport.scale + viewport.left, y * viewport.scale + viewport.top);
  });
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.setLineDash([]);
  context.lineWidth = INK_SELECTION_LINE.edgeWidth;
  context.strokeStyle = INK_SELECTION_LINE.edge;
  context.stroke();
  context.setLineDash([...INK_SELECTION_LINE.dash]);
  context.lineWidth = INK_SELECTION_LINE.width;
  context.strokeStyle = INK_SELECTION_LINE.color;
  context.stroke();
};

/**
 * The background and the ink as one image, `scale` canvas pixels to each of the ink's units: what "Save" exports. A
 * worksheet's page saves at its fitted width on the screen, its points scaled.
 */
export const renderScaledInkImage = ({
  background,
  scale,
  strokes,
}: {
  readonly background: InkBackground;
  readonly scale: number;
  readonly strokes: readonly Stroke[];
}): HTMLCanvasElement => {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(background.size.width * scale);
  canvas.height = Math.round(background.size.height * scale);
  const context = canvas.getContext('2d');
  if (context) {
    paintScene(context, { background, pixelRatio: 1, strokes, viewport: { ...IDENTITY_VIEWPORT, scale } });
  }
  return canvas;
};

/** The background and the ink as one image, at the background's own size: the shared screen's frame, saved. */
export const renderInkImage = (background: InkBackground, strokes: readonly Stroke[]): HTMLCanvasElement =>
  renderScaledInkImage({ background, scale: 1, strokes });

/** A copy of a video's current frame, at its own size: the frozen frame stays when the video moves on. */
export const copyFrame = (video: HTMLVideoElement): InkBackground | undefined => {
  const size = { height: video.videoHeight, width: video.videoWidth };
  if (size.width === 0 || size.height === 0) {
    return undefined;
  }
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  canvas.getContext('2d')?.drawImage(video, 0, 0, size.width, size.height);
  return { image: canvas, size };
};

/**
 * A board's picture for the board list: its page's pattern and all its ink, as the board shows them, made smaller.
 */
export const paintThumbnail = (
  canvas: HTMLCanvasElement,
  { paper, strokes }: { readonly paper: InkPaper; readonly strokes: readonly Stroke[] },
): void => {
  canvas.width = THUMBNAIL_SIZE.width;
  canvas.height = THUMBNAIL_SIZE.height;
  const context = canvas.getContext('2d');
  if (!context) {
    return;
  }
  const { left, size, top } = boardPart(strokes, 0);
  const { scale } = fitContain(size, THUMBNAIL_SIZE);
  const viewport = { left: -left * scale, scale, top: -top * scale };
  clearCanvas(context);
  drawPaper(context, { paper, pixelRatio: 1, size: THUMBNAIL_SIZE, viewport });
  drawScene(context, { background: undefined, pixelRatio: 1, strokes, viewport });
};

/**
 * The whiteboard as a picture to save: all its ink, on the board's paper colour, never transparent, its pattern over all of it as at 100 %, then its ink. The instruments lie over the ink, never in it.
 */
export const renderBoardPicture = ({
  paper,
  strokes,
}: {
  readonly paper: InkPaper;
  readonly strokes: readonly Stroke[];
}): HTMLCanvasElement => {
  const { left, pixels, scale, size, top } = boardPictureFrame(strokes);
  const viewport = { left: -left, scale: 1, top: -top };
  const canvas = document.createElement('canvas');
  canvas.width = pixels.width;
  canvas.height = pixels.height;
  const context = canvas.getContext('2d');
  if (!context) {
    return canvas;
  }
  context.fillStyle = BOARD_PAPER_COLOR;
  context.fillRect(0, 0, pixels.width, pixels.height);
  drawPaper(context, { paper, pixelRatio: scale, size, viewport });
  drawScene(context, { background: undefined, pixelRatio: scale, strokes, viewport });
  return canvas;
};
