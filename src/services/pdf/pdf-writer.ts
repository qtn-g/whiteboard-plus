// The one module that knows pdf-lib: it writes a worksheet's ink into its own PDF. Loaded the first time a worksheet
// opens, a part of the app precached with it: a PDF is made with no network.
import { strokePaint, svgToPage, visibleBox } from './pdf-ink';

import type { PDFPage } from 'pdf-lib';
import type { Stroke } from '../../types/ink.types';
import type { PdfBox, PdfPageGeometry } from '../../types/pdf-ink.types';
import type { InkedPdf, PdfWriteError } from '../../types/pdf-writer.types';
import type { Result } from '../../types/result.types';

type PdfLibrary = typeof import('pdf-lib');

const loadLibrary = async (): Promise<Result<PdfLibrary, 'notLoaded'>> => {
  try {
    return { ok: true, value: await import('pdf-lib') };
  } catch {
    return { error: 'notLoaded', ok: false };
  }
};

/** Loads the library ahead of time, as a worksheet opens: saving it then asks nothing of the network. */
export const preloadPdfWriter = (): void => {
  void loadLibrary();
};

/** A rectangle as pdf-lib gives it, whichever way its corners were written. */
const boxOf = ({ height, width, x, y }: ReturnType<PDFPage['getMediaBox']>): PdfBox => ({
  xMax: Math.max(x, x + width),
  xMin: Math.min(x, x + width),
  yMax: Math.max(y, y + height),
  yMin: Math.min(y, y + height),
});

const geometryOf = (page: PDFPage): PdfPageGeometry => ({
  box: visibleBox({ crop: boxOf(page.getCropBox()), media: boxOf(page.getMediaBox()) }),
  rotation: page.getRotation().angle,
});

/** A page's ink over its content, where it was drawn: the page's own content is left as it was. */
const drawPageInk = (
  library: PdfLibrary,
  { page, strokes }: { readonly page: PDFPage; readonly strokes: readonly Stroke[] },
): void => {
  const paints = strokes.map(strokePaint).filter((paint) => paint.path !== '');
  if (paints.length === 0) {
    return;
  }
  page.pushOperators(library.pushGraphicsState(), library.concatTransformationMatrix(...svgToPage(geometryOf(page))));
  paints.forEach(({ color, opacity, path }) => {
    page.drawSvgPath(path, { color: library.rgb(...color), opacity, x: 0, y: 0 });
  });
  page.pushOperators(library.popGraphicsState());
};

const writeWith = async (library: PdfLibrary, { bytes, pages }: InkedPdf): Promise<Result<Uint8Array, 'damaged'>> => {
  try {
    const pdf = await library.PDFDocument.load(bytes, { updateMetadata: false });
    pdf.getPages().forEach((page, index) => {
      drawPageInk(library, { page, strokes: pages[index] ?? [] });
    });
    return { ok: true, value: await pdf.save() };
  } catch {
    return { error: 'damaged', ok: false };
  }
};

/**
 * A worksheet's PDF with its ink: every page of its file as it is, its text still text, in order and at its size, each
 * page's own ink printed over it, the highlighter translucent. Made in the browser: nothing leaves the Mac.
 */
export const writeInkedPdf = async (inked: InkedPdf): Promise<Result<Uint8Array, PdfWriteError>> => {
  const library = await loadLibrary();
  return library.ok ? writeWith(library.value, inked) : library;
};
