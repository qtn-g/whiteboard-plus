import type { InkSize } from './ink.types';
import type { Result } from './result.types';

/**
 * Why a file did not open as a PDF: it is damaged, or not a PDF at all, or it asks for a password; or the PDF library
 * itself did not load, as when an update of the app replaced it.
 */
export type PdfOpenError = 'damaged' | 'locked' | 'notLoaded';

/** Why a page did not render: another page was asked for first, or the file could not draw it. */
export type PdfRenderError = 'cancelled' | 'failed';

/** A page to draw, at a scale from its PDF points to the canvas's pixels, until the signal aborts. */
export interface PdfPageRender {
  readonly pageNumber: number;
  readonly scale: number;
  readonly signal: AbortSignal;
}

/** A small picture of a page, as wide as asked, in pixels. */
export interface PdfPagePicture {
  readonly pageNumber: number;
  readonly width: number;
}

/** A PDF open for reading: what the app knows of it, with no type of the library's. Its pages count from 1. */
export interface PdfDocument {
  readonly pageCount: number;
  /** A page's size in PDF points, at scale 1: the units its ink is kept in. */
  pageSize(pageNumber: number): Promise<Result<InkSize, PdfRenderError>>;
  /** A page drawn on a canvas of its own, its size in points times the scale. */
  renderPage(render: PdfPageRender): Promise<Result<HTMLCanvasElement, PdfRenderError>>;
  /** A page as a small JPEG, as a data URL: the list's picture of a worksheet. */
  pagePicture(picture: PdfPagePicture): Promise<Result<string, PdfRenderError>>;
  /** Lets the file and its worker go. */
  close(): void;
}
