import type { InstrumentName } from '../ink/instruments.constants';
import type { Compass, CompassGesture } from './compass.types';
import type { InkPoint, InkViewport } from './ink.types';
import type { Ruler } from './ruler.types';
import type { GuideEdge, SetSquare, SetSquareGesture } from './set-square.types';

/** How each instrument lies on the board. */
export interface InstrumentPlaces {
  readonly compass: Compass;
  readonly ruler: Ruler;
  readonly setSquare: SetSquare;
}

/** What a finger that took an instrument does with it. */
export interface InstrumentGestures {
  readonly compass: CompassGesture;
  readonly ruler: SetSquareGesture;
  readonly setSquare: SetSquareGesture;
}

/** An instrument lying on the board: which one, and how it lies. */
export type Instrument<Name extends InstrumentName = InstrumentName> = {
  readonly [Each in Name]: { readonly name: Each; readonly place: InstrumentPlaces[Each] };
}[Name];

/** A finger holding an instrument: which one, and what it does with it. */
export type InstrumentHold<Name extends InstrumentName = InstrumentName> = {
  readonly [Each in Name]: { readonly name: Each; readonly gesture: InstrumentGestures[Each] };
}[Name];

/** A finger down on the board: its place, and the zoom, as what it takes is a finger wide on the screen. */
export interface InstrumentTouch {
  readonly point: InkPoint;
  readonly scale: number;
}

/** What an instrument shows in a black pill while a finger turns or opens it, and where, in the ink's own units. */
export interface InstrumentReading {
  readonly at: InkPoint;
  readonly text: string;
}

/** What draws an instrument: the canvas's pixels, and the view the ink is seen through. */
export interface InstrumentView {
  readonly pixelRatio: number;
  readonly viewport: InkViewport;
}

/** One instrument to draw: how it lies, and the view it is seen through. */
export interface InstrumentDrawing<Name extends InstrumentName> {
  readonly place: InstrumentPlaces[Name];
  readonly view: InstrumentView;
}

/** What draws the instruments: how they lie, the last on top, and what the one held reads. */
export interface InstrumentsScene extends InstrumentView {
  readonly instruments: readonly Instrument[];
  readonly reading: InstrumentReading | undefined;
}

/** What an instrument does: how it is laid, taken, moved and read, and which edges it offers a stroke. */
export interface InstrumentRules<Name extends InstrumentName> {
  readonly place: (center: InkPoint) => InstrumentPlaces[Name];
  /** What a finger down here does with it: nothing when it is not on it. */
  readonly take: (place: InstrumentPlaces[Name], touch: InstrumentTouch) => InstrumentGestures[Name] | undefined;
  /** How it lies as the finger holding it moves: nothing while the finger means no move. */
  readonly move: (gesture: InstrumentGestures[Name], point: InkPoint) => InstrumentPlaces[Name] | undefined;
  readonly edges: (place: InstrumentPlaces[Name], point: InkPoint) => readonly GuideEdge[];
  /** What it reads while held so, in the app's language: nothing while it only slides. */
  readonly read: (
    gesture: InstrumentGestures[Name],
    held: { readonly place: InstrumentPlaces[Name]; readonly locale: string },
  ) => InstrumentReading | undefined;
}
