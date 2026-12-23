import type { CompassSweep } from './compass.types';
import type { FactorRange, SelectionTransform } from './ink-selection.types';
import type { Question } from './notifier.types';
import type { GuideEdge } from './set-square.types';

/**
 * The tools: "Sélection" takes ink to move, resize, recolour, copy or remove it; "Déplacer" moves the page, and leaves
 * the ink alone.
 */
export type InkTool = 'pen' | 'highlighter' | 'eraser' | 'select' | 'move';

/** The tools kept for the next lesson: never "Déplacer", so a lesson starts with a tool that writes. */
export type InkKeptTool = Exclude<InkTool, 'move'>;

/** The tools that leave a stroke. */
export type StrokeTool = Exclude<InkTool, 'eraser' | 'select' | 'move'>;

export type InkColor = 'black' | 'blue' | 'red' | 'green' | 'orange' | 'purple';

/** The highlighter's own colours: bright, for the words to read through them. */
export type InkHighlight = 'yellow' | 'green' | 'pink' | 'blue';

export type InkWidth = 'thin' | 'medium' | 'thick';

/** How the eraser rubs out: only the ink it passes over ("Par endroits"), or every stroke it touches, whole. */
export type InkEraser = 'part' | 'stroke';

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
  /** The pen's colour. */
  readonly color: InkColor;
  /** The highlighter's colour: each tool remembers its own. */
  readonly highlight: InkHighlight;
  readonly width: InkWidth;
  readonly eraser: InkEraser;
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

/**
 * What keeps a worksheet's page in view: the pane, where the ink's units land in it at 100 %, and the page, from its top left
 * corner, in the ink's own units.
 */
export interface ViewLimits {
  readonly base: InkViewport;
  readonly box: InkSize;
  readonly page: InkSize;
}

/** What keeps a whiteboard in view: the pane, and the used part of the board, in the ink's own units. */
export interface BoardViewLimits {
  readonly box: InkSize;
  readonly used: InkBounds;
}

/** Where the ink's own units land on the canvas, in CSS pixels: x × scale + left. */
export interface InkViewport {
  readonly left: number;
  readonly top: number;
  readonly scale: number;
}

/** A finger moving the page with "Déplacer": where it went down on the screen, and the view then. */
export interface ViewSlide {
  readonly from: InkPoint;
  readonly view: InkViewport;
}

/**
 * The eraser's way over the ink: the points it went through, in order, the line between them included, and how far it
 * reaches round them, both in the ink's own units. One point: a touch.
 */
export interface EraserPath {
  readonly points: readonly InkPoint[];
  readonly radius: number;
}

/** A stretch of a line from one place to another, each a fraction of the way along it: 0 at its start. */
export interface LineSpan {
  readonly from: number;
  readonly to: number;
}

/** A segment of a line, from one point to the next: a stroke's, or the eraser's path's. */
export type InkSegment = readonly [start: InkPoint, end: InkPoint];

/** A box round some ink, in the ink's own units. */
export interface InkBounds {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

/**
 * A stroke being drawn, a stroke ruled along an instrument's edge (from where it started along that edge, its points
 * `spacing` apart), an arc drawn by the compass as it turns, the strokes an eraser has touched so far, whole ("Trait
 * entier"), or the pieces an eraser has left so far of each stroke it crossed ("Par endroits"), each piece at least
 * `minLength` long, none for a stroke rubbed out: they take its place in the ink as it is then, so a change made to the
 * ink during the rub is kept. Both erasers keep the last point the eraser went through, `radius` its reach, in the
 * ink's own units: the next step rubs along the way from it. With "Sélection": a loop drawn round the ink, which leaves
 * nothing; the selected strokes moved from where the finger went down, their frame kept within its limits; or resized
 * about their frame's top left corner, `reach` the handle's distance from it when the finger went down, `grip` how far
 * from the handle's centre the finger holds it, the factor within its range. A move and a resize say how far they went
 * as a transform of the selection.
 */
export type InkGesture =
  | { readonly kind: 'draw'; readonly stroke: Stroke; readonly minDistance: number }
  | {
      readonly kind: 'rule';
      readonly stroke: Stroke;
      readonly edge: GuideEdge;
      readonly from: number;
      readonly spacing: number;
    }
  | { readonly kind: 'arc'; readonly stroke: Stroke; readonly sweep: CompassSweep }
  | {
      readonly kind: 'erase';
      readonly erased: ReadonlySet<Stroke>;
      readonly radius: number;
      readonly last: InkPoint;
    }
  | {
      readonly kind: 'rub';
      readonly cuts: ReadonlyMap<Stroke, readonly Stroke[]>;
      readonly radius: number;
      readonly last: InkPoint;
      readonly minLength: number;
    }
  | { readonly kind: 'loop'; readonly points: readonly InkPoint[]; readonly minDistance: number }
  | {
      readonly kind: 'move';
      readonly selection: readonly Stroke[];
      readonly from: InkPoint;
      readonly frame: InkBounds;
      readonly limits: InkBounds;
      readonly transform: SelectionTransform;
    }
  | {
      readonly kind: 'resize';
      readonly selection: readonly Stroke[];
      readonly origin: InkPoint;
      readonly reach: number;
      readonly grip: InkPoint;
      readonly range: FactorRange;
      readonly transform: SelectionTransform;
    };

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

/** Lines repeated every `period` along one direction, in the ink's own units, from the board's origin, either way. */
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
