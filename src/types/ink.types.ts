import type { Question } from './notifier.types';

export type InkTool = 'pen' | 'highlighter' | 'eraser';

/** The tools that leave a stroke. */
export type StrokeTool = Exclude<InkTool, 'eraser'>;

export type InkColor = 'black' | 'blue' | 'red' | 'green' | 'orange' | 'purple';

export type InkWidth = 'thin' | 'medium' | 'thick';

/** A point in the ink's own units: CSS pixels on the whiteboard, the shared screen's pixels on the screen. */
export type InkPoint = readonly [x: number, y: number];

/** A stroke is data: it is drawn again at any size, and saved as it is. */
export interface Stroke {
  readonly tool: StrokeTool;
  /** A CSS colour. */
  readonly color: string;
  /** The diameter, in the ink's own units. */
  readonly size: number;
  readonly points: readonly InkPoint[];
}

/** How a tool's stroke takes its shape from its points, each from 0 to 1. */
export interface StrokeShape {
  /** Whether the line thins with speed, as with a felt pen, when the board reports no pressure. */
  readonly simulatePressure: boolean;
  /** How much the outline's corners are rounded. */
  readonly smoothing: number;
  /** How much the line lags behind the pointer to stay smooth. */
  readonly streamline: number;
  /** How much the line thins where it is drawn fast. */
  readonly thinning: number;
}

export interface InkSettings {
  readonly tool: InkTool;
  readonly color: InkColor;
  readonly width: InkWidth;
}

/** The strokes, with what undo and redo go back and forth to. */
export interface InkHistory {
  readonly past: readonly (readonly Stroke[])[];
  readonly strokes: readonly Stroke[];
  readonly future: readonly (readonly Stroke[])[];
}

export interface InkSize {
  readonly width: number;
  readonly height: number;
}

/** Which way the dock's zoom buttons go. */
export type ZoomDirection = 'in' | 'out';

/** Where the ink's own units land on the canvas, in CSS pixels: x × scale + left. */
export interface InkViewport {
  readonly left: number;
  readonly top: number;
  readonly scale: number;
}

/** The point an eraser touches, and how far it reaches, both in the ink's own units. */
export interface InkTarget {
  readonly point: InkPoint;
  readonly radius: number;
}

/** A stroke being drawn, or the strokes an eraser has touched so far. */
export type InkGesture =
  | { readonly kind: 'draw'; readonly stroke: Stroke; readonly minDistance: number }
  | { readonly kind: 'erase'; readonly erased: ReadonlySet<Stroke>; readonly radius: number };

export interface GestureStart {
  readonly settings: InkSettings;
  readonly point: InkPoint;
  /** The viewport's scale: widths and the eraser are set in CSS pixels, and stored in the ink's own units. */
  readonly scale: number;
  readonly strokes: readonly Stroke[];
}

export interface GestureStep {
  readonly points: readonly InkPoint[];
  readonly strokes: readonly Stroke[];
}

/** An image under the ink, as big as the ink's own units say: the frozen frame of the shared screen. */
export interface InkBackground {
  readonly image: CanvasImageSource;
  readonly size: InkSize;
}

export interface InkScene {
  readonly strokes: readonly Stroke[];
  readonly viewport: InkViewport;
  readonly pixelRatio: number;
  readonly background: InkBackground | undefined;
}

/** What the frame controls offer: none, nothing to freeze yet, a live frame, or a frozen one. */
export type InkFrameMode = 'none' | 'unavailable' | 'live' | 'frozen';

/** An app whose ink layer can freeze its picture and save it: the screen app and its video. */
export interface InkFrameSource {
  inkFrame(): HTMLVideoElement;
}

/** An app or a layer that holds ink: leaving it would lose what was drawn. */
export interface InkHolder {
  hasInk(): boolean;
}

/** An app that asks in its own words before its ink is lost, as the shared screen does: its share stops with it. */
export interface InkLossAsker {
  inkLossQuestion(): Question | undefined;
}
