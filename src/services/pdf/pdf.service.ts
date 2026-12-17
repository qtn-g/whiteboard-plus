// The one module that knows pdf.js: the rest of the app sees `PdfDocument` only. The legacy build: it brings the
// newest JavaScript the library uses with it, which Safari and the Chrome of a school's Mac may not have yet. Its
// worker is a file of the build, precached with the others, so a worksheet opens with no network; so are the files the
// worker fetches by name, its image decoders first: without them a scan from the school's copier shows blank.
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';

import {
  PDF_ASSET_FOLDER,
  PDF_ASSETS_PATH,
  PDF_CANCELLED_ERROR,
  PDF_PASSWORD_ERROR,
  PDF_PICTURE_QUALITY,
  PDF_PICTURE_TYPE,
} from './pdf.constants';

import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
import type { InkSize } from '../../types/ink.types';
import type { PdfDocument, PdfOpenError, PdfPageRender, PdfRenderError } from '../../types/pdf.types';
import type { Result } from '../../types/result.types';

const isNamed = (error: unknown, name: string): boolean =>
  typeof error === 'object' && error !== null && 'name' in error && error.name === name;

/**
 * The library, loaded the first time a worksheet opens: the launcher and the other apps never wait for it. It may not
 * load, as when an update of the app replaced it on the server and in the cache.
 */
const loadLibrary = async (): Promise<Result<typeof import('pdfjs-dist/legacy/build/pdf.mjs'), 'notLoaded'>> => {
  try {
    const library = await import('pdfjs-dist/legacy/build/pdf.mjs');
    library.GlobalWorkerOptions.workerSrc = workerUrl;
    return { ok: true, value: library };
  } catch {
    return { error: 'notLoaded', ok: false };
  }
};

/** A folder of the files pdf.js fetches by name, as a whole address: the worker resolves none against the page. */
const assetFolderUrl = (folder: string): string =>
  new URL(`${import.meta.env.BASE_URL}${PDF_ASSETS_PATH}${folder}/`, window.location.href).href;

const renderErrorOf = (error: unknown): PdfRenderError =>
  isNamed(error, PDF_CANCELLED_ERROR) ? 'cancelled' : 'failed';

const readPage = async (
  document: PDFDocumentProxy,
  pageNumber: number,
): Promise<Result<PDFPageProxy, PdfRenderError>> => {
  try {
    return { ok: true, value: await document.getPage(pageNumber) };
  } catch {
    return { error: 'failed', ok: false };
  }
};

const drawPage = async (
  page: PDFPageProxy,
  { scale, signal }: Omit<PdfPageRender, 'pageNumber'>,
): Promise<Result<HTMLCanvasElement, PdfRenderError>> => {
  if (signal.aborted) {
    return { error: 'cancelled', ok: false };
  }
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  const task = page.render({ canvas, viewport });
  signal.addEventListener('abort', () => task.cancel(), { once: true });
  try {
    await task.promise;
    return { ok: true, value: canvas };
  } catch (error) {
    // A canvas left as it is keeps its memory until it is collected: Safari counts it against all canvases.
    canvas.width = 0;
    canvas.height = 0;
    return { error: renderErrorOf(error), ok: false };
  }
};

const wrapDocument = (pdf: PDFDocumentProxy): PdfDocument => {
  const renderPage: PdfDocument['renderPage'] = async ({ pageNumber, ...render }) => {
    const page = await readPage(pdf, pageNumber);
    return page.ok ? drawPage(page.value, render) : page;
  };
  return {
    close: () => {
      void pdf.loadingTask.destroy();
    },
    pageCount: pdf.numPages,
    pagePicture: async ({ pageNumber, width }) => {
      const page = await readPage(pdf, pageNumber);
      if (!page.ok) {
        return page;
      }
      const scale = width / page.value.getViewport({ scale: 1 }).width;
      const drawn = await drawPage(page.value, { scale, signal: new AbortController().signal });
      return drawn.ok ? { ok: true, value: drawn.value.toDataURL(PDF_PICTURE_TYPE, PDF_PICTURE_QUALITY) } : drawn;
    },
    pageSize: async (pageNumber): Promise<Result<InkSize, PdfRenderError>> => {
      const page = await readPage(pdf, pageNumber);
      if (!page.ok) {
        return page;
      }
      const { height, width } = page.value.getViewport({ scale: 1 });
      return { ok: true, value: { height, width } };
    },
    renderPage,
  };
};

/**
 * Opens a PDF from its bytes: a copy of them, as the library hands what it is given to its worker. A file that asks for
 * a password is `locked`; anything else it cannot read, `damaged`.
 */
export const openPdf = async (bytes: ArrayBuffer): Promise<Result<PdfDocument, PdfOpenError>> => {
  const library = await loadLibrary();
  if (!library.ok) {
    return library;
  }
  const task = library.value.getDocument({
    data: new Uint8Array(bytes.slice(0)),
    iccUrl: assetFolderUrl(PDF_ASSET_FOLDER.icc),
    standardFontDataUrl: assetFolderUrl(PDF_ASSET_FOLDER.standardFonts),
    wasmUrl: assetFolderUrl(PDF_ASSET_FOLDER.wasm),
  });
  try {
    return { ok: true, value: wrapDocument(await task.promise) };
  } catch (error) {
    void task.destroy();
    return { error: isNamed(error, PDF_PASSWORD_ERROR) ? 'locked' : 'damaged', ok: false };
  }
};
