import type { InkSize, Stroke } from './ink.types';
import type { PdfDocument } from './pdf.types';
import type { Worksheet } from './storage.types';

/**
 * Why a file was not opened: not a PDF, over the size limit, unreadable, locked by a password, not kept, or the PDF
 * library did not load.
 */
export type WorksheetImportError = 'notPdf' | 'tooLarge' | 'damaged' | 'locked' | 'notKept' | 'notLoaded';

/**
 * Why a kept worksheet did not open again: its file is gone, unreadable, the Mac could not read it, or the PDF library
 * did not load.
 */
export type WorksheetOpenError = 'missing' | 'damaged' | 'unavailable' | 'notLoaded';

/** A file as the picker or a drop gives it: what can be checked before reading it. */
export interface WorksheetFileFacts {
  readonly name: string;
  readonly type: string;
  readonly size: number;
}

/**
 * A worksheet open in a pane: its record, its PDF open for drawing its pages, and its file's bytes, which make its PDF
 * with its ink even when the Mac cannot read the worksheet again.
 */
export interface OpenWorksheet {
  readonly worksheet: Worksheet;
  readonly document: PdfDocument;
  readonly bytes: ArrayBuffer;
}

/** A new worksheet's record, before it is kept. */
export interface NewWorksheet {
  readonly id: string;
  readonly name: string;
  readonly pageCount: number;
  readonly picture: string;
  readonly now: number;
}

/** A page's ink changed: its strokes, now. */
export interface PageInk {
  readonly page: number;
  readonly strokes: readonly Stroke[];
  readonly now: number;
}

/** What sets how sharp a page is drawn: its fit in the pane, the screen's density, the zoom and the page's size. */
export interface PageRenderNeeds {
  readonly fittedScale: number;
  readonly pixelRatio: number;
  readonly zoom: number;
  readonly size: InkSize;
}
