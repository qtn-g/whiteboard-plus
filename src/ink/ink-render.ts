import { STROKE_OPACITY, THUMBNAIL_MIN_EXTENT, THUMBNAIL_SIZE } from './ink.constants';
import { fitContain, IDENTITY_VIEWPORT, inkExtent, outlinePath, strokeOutline } from './ink-geometry';

import type { InkBackground, InkScene, Stroke } from '../types/ink.types';

// A finished stroke never changes: its path is drawn once, in the ink's own units, whatever the viewport.
const paths = new WeakMap<Stroke, Path2D>();

const pathOf = (stroke: Stroke): Path2D => {
  const cached = paths.get(stroke);
  if (cached) {
    return cached;
  }
  const path = new Path2D(outlinePath(strokeOutline(stroke, true)));
  paths.set(stroke, path);
  return path;
};

const paintPath = (context: CanvasRenderingContext2D, { path, stroke }: { path: Path2D; stroke: Stroke }): void => {
  context.globalAlpha = STROKE_OPACITY[stroke.tool];
  context.fillStyle = stroke.color;
  context.fill(path);
  context.globalAlpha = 1;
};

/** Clears the canvas and draws a scene: the background, then the strokes, in the viewport. */
export const paintScene = (context: CanvasRenderingContext2D, scene: InkScene): void => {
  const { pixelRatio, viewport } = scene;
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, context.canvas.width, context.canvas.height);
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

/** Draws a stroke still under way: its outline changes with each point, so it is not kept. */
export const paintLiveStroke = (context: CanvasRenderingContext2D, scene: InkScene & { live: Stroke }): void => {
  paintScene(context, { ...scene, strokes: [] });
  paintPath(context, { path: new Path2D(outlinePath(strokeOutline(scene.live, false))), stroke: scene.live });
};

/** The background and the ink as one image, at the background's own size: what "Save" exports. */
export const renderInkImage = (background: InkBackground, strokes: readonly Stroke[]): HTMLCanvasElement => {
  const canvas = document.createElement('canvas');
  canvas.width = background.size.width;
  canvas.height = background.size.height;
  const context = canvas.getContext('2d');
  if (context) {
    paintScene(context, { background, pixelRatio: 1, strokes, viewport: IDENTITY_VIEWPORT });
  }
  return canvas;
};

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

/** A board's picture for the board list: its ink from the top left corner, as the board shows it, made smaller. */
export const paintThumbnail = (canvas: HTMLCanvasElement, strokes: readonly Stroke[]): void => {
  canvas.width = THUMBNAIL_SIZE.width;
  canvas.height = THUMBNAIL_SIZE.height;
  const context = canvas.getContext('2d');
  if (!context) {
    return;
  }
  const extent = inkExtent(strokes);
  const content = {
    height: Math.max(extent.height, THUMBNAIL_MIN_EXTENT.height),
    width: Math.max(extent.width, THUMBNAIL_MIN_EXTENT.width),
  };
  const { scale } = fitContain(content, THUMBNAIL_SIZE);
  paintScene(context, { background: undefined, pixelRatio: 1, strokes, viewport: { left: 0, scale, top: 0 } });
};
