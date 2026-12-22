/** A stand-in camera: its id and label as the browser gives them, the size of its picture, its ground and its word. */
export interface StandInCamera {
  readonly deviceId: string;
  readonly label: string;
  readonly width: number;
  readonly height: number;
  readonly ground: string;
  readonly word: string;
}

/** A stroke as an ink surface holds it, read from the page: its colour and its points, in the ink's own units. */
export interface ReadStroke {
  readonly color: string;
  readonly points: readonly (readonly [number, number])[];
}

/** The box round a stroke's points, in the ink's own units. */
export interface StrokeBox {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

/** A place in CSS pixels: from the left, then from the top. */
export type Place = readonly [number, number];

/** An element's box on the screen, in CSS pixels. */
export interface ScreenBox {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** A line to draw and select on an app's ink, by its tag: from one place to another, from the ink's top left corner. */
export interface BarCheck {
  readonly app: string;
  readonly stroke: readonly [Place, Place];
}
