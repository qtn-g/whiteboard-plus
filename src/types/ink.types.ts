import type { Question } from './notifier.types';
import type { SetSquareEdge } from './set-square.types';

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

/** The room round a page fitted to its canvas's width, in CSS pixels: above it, and on either side of it. */
export interface InkPageMargin {
  readonly top: number;
  readonly side: number;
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

/**
 * A stroke being drawn, a stroke ruled along an edge of the set square (from where it started along that edge, its
 * points `spacing` apart), or the strokes an eraser has touched so far.
 */
export type InkGesture =
  | { readonly kind: 'draw'; readonly stroke: Stroke; readonly minDistance: number }
  | {
      readonly kind: 'rule';
      readonly stroke: Stroke;
      readonly edge: SetSquareEdge;
      readonly from: number;
      readonly spacing: number;
    }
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

/** An image under the ink, as big as the ink's own units say: the frozen frame of the shared screen, a PDF's page. */
export interface InkBackground {
  readonly image: CanvasImageSource;
  readonly size: InkSize;
}

/** How a line of a page's pattern looks: a plain line, the darker baseline of writing lines, a square's, a staff's. */
export type PaperTone = 'line' | 'baseline' | 'square' | 'staff';

/** A line of a pattern, where it falls in each repeat of it, in the ink's own units. */
export interface PaperLine {
  readonly offset: number;
  readonly tone: PaperTone;
}

/** A shaded band of a pattern, between two places in each repeat of it: the x-height of writing lines. */
export interface PaperBand {
  readonly from: number;
  readonly to: number;
}

/** Lines repeated every `period` along one direction, in the ink's own units, from the board's top left corner. */
export interface PaperRuling {
  readonly period: number;
  readonly lines: readonly PaperLine[];
  readonly bands: readonly PaperBand[];
}

/**
 * What a page shows under its ink, in the ink's own units from its top left corner: nothing, a grid of dots `step`
 * apart, or lines repeated down the page (`rows`) and, for squares, across it (`columns`).
 */
export type InkPaper =
  | { readonly kind: 'blank' }
  | { readonly kind: 'dots'; readonly step: number }
  | { readonly kind: 'ruled'; readonly rows: PaperRuling; readonly columns: PaperRuling | undefined };

/** A line of a pattern on the canvas: where it falls, in CSS pixels from the canvas's edge, and how it looks. */
export interface PaperMark {
  readonly position: number;
  readonly tone: PaperTone;
}

/** A shaded band on the canvas, in CSS pixels from its top. */
export interface PaperSpan {
  readonly from: number;
  readonly to: number;
}

/** The dots on the canvas: the first one's place and their spacing, in CSS pixels. */
export interface PaperDots {
  readonly left: number;
  readonly top: number;
  readonly step: number;
}

/** What a pattern draws on a canvas of a given size, seen through a viewport: only what shows. */
export interface PaperMarks {
  readonly rows: readonly PaperMark[];
  readonly columns: readonly PaperMark[];
  readonly bands: readonly PaperSpan[];
  readonly dots: PaperDots | undefined;
}

/** A page's pattern on a canvas: the canvas's size in CSS pixels, and the viewport the ink is seen through. */
export interface PaperView {
  readonly paper: InkPaper;
  readonly viewport: InkViewport;
  readonly size: InkSize;
}

/** How a tone draws: its colour, and its thickness in the canvas's own pixels, the screen's. */
export interface PaperToneStyle {
  readonly color: string;
  readonly thickness: number;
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
