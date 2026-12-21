import type { Stroke } from './ink.types';

/** Why a worksheet's PDF could not be made: the library that writes it did not load, or the file does not read. */
export type PdfWriteError = 'notLoaded' | 'damaged';

/** A worksheet's file, and each page's ink, the first page's first, in PDF points as each page shows. */
export interface InkedPdf {
  readonly bytes: ArrayBuffer;
  readonly pages: readonly (readonly Stroke[])[];
}
