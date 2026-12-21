import type { Download } from '@playwright/test';

/** A place in a picture, as a share of its width and height from its top left corner. */
export type Spot = readonly [x: number, y: number];

/** A colour as red, green and blue. */
export type Rgb = readonly [red: number, green: number, blue: number];

/** A PNG's size, and its colours at the spots asked for. */
export interface Picture {
  readonly width: number;
  readonly height: number;
  readonly colors: readonly Rgb[];
}

/** A PNG downloaded, and the spots to read its colours at. */
export interface PngReading {
  readonly download: Download;
  readonly spots: readonly Spot[];
}

/** The browser a test runs in, and the ground of the sheet now under the camera. */
export interface SheetWait {
  readonly browserName: string;
  readonly ground: string;
}
