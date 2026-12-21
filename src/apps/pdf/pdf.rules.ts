import { i18n } from '../../i18n/i18n';
import { WORKSHEET_MAX_BYTES } from '../../services/storage/storage.constants';
import {
  FILE_NAME_FORBIDDEN,
  FILE_NAME_REPLACEMENT,
  PDF_EXTENSION,
  PDF_MIME_TYPE,
  PDF_RENDER_MAX_PIXELS,
  PDF_SIGNATURE,
  PDF_SIGNATURE_SEARCH_BYTES,
} from './pdf.constants';

import type { NewWorksheet, PageInk, PageRenderNeeds, WorksheetFileFacts } from '../../types/pdf-app.types';
import type { Result } from '../../types/result.types';
import type { Worksheet } from '../../types/storage.types';

const isPdfName = (name: string): boolean => name.toLowerCase().endsWith(PDF_EXTENSION);

/**
 * Whether a file may be opened, from what the Finder says of it: a PDF by its type or its name, at most the size limit.
 * Its bytes are checked once read.
 */
export const checkWorksheetFile = (file: WorksheetFileFacts): Result<void, 'notPdf' | 'tooLarge'> => {
  if (!(file.type === PDF_MIME_TYPE || isPdfName(file.name))) {
    return { error: 'notPdf', ok: false };
  }
  if (file.size > WORKSHEET_MAX_BYTES) {
    return { error: 'tooLarge', ok: false };
  }
  return { ok: true, value: undefined };
};

/** Whether bytes start as a PDF does: its signature within the first kilobyte. */
export const hasPdfSignature = (bytes: ArrayBuffer): boolean =>
  new TextDecoder('latin1').decode(bytes.slice(0, PDF_SIGNATURE_SEARCH_BYTES)).includes(PDF_SIGNATURE);

/** A worksheet's name as the header shows it: its file's name, without ".pdf". */
export const worksheetTitle = (name: string): string => (isPdfName(name) ? name.slice(0, -PDF_EXTENSION.length) : name);

/**
 * The worksheet's PDF with its ink, named as the teacher reads it: the worksheet's name as its header shows it, each
 * character a file name cannot hold made a "-", then "annotée" and the date and time, as every saved file has them.
 */
export const annotatedFileName = ({ name, stamp }: { readonly name: string; readonly stamp: string }): string =>
  `${i18n.t('apps.pdf.export.fileName', {
    name: worksheetTitle(name).replace(FILE_NAME_FORBIDDEN, FILE_NAME_REPLACEMENT),
    stamp,
  })}${PDF_EXTENSION}`;

/** A page within the worksheet: a page shown last that is gone shows the nearest one. */
export const clampPage = (page: number, pageCount: number): number =>
  Math.min(Math.max(1, Math.round(page)), Math.max(1, pageCount));

/** The pages worth drawing now: the one shown, then the next and the one before, ahead of time. */
export const pagesAround = (page: number, pageCount: number): readonly number[] =>
  [page, page + 1, page - 1].filter((each) => each >= 1 && each <= pageCount);

/**
 * How many canvas pixels a page takes per PDF point: its fit to the pane, times the screen's density, times the zoom
 * when zoomed in, so the page stays sharp on the board; never more than a canvas holds.
 */
export const pageRenderScale = ({ fittedScale, pixelRatio, size, zoom }: PageRenderNeeds): number => {
  const wanted = fittedScale * pixelRatio * Math.max(1, zoom);
  const largest = Math.sqrt(PDF_RENDER_MAX_PIXELS / (size.width * size.height));
  return Math.min(wanted, largest);
};

/** A worksheet just opened: no ink on any page, on its first page. */
export const createWorksheet = ({ id, name, now, pageCount, picture }: NewWorksheet): Worksheet => ({
  createdAt: now,
  id,
  name,
  pageCount,
  pageShown: 1,
  pages: Array.from({ length: pageCount }, () => []),
  picture,
  updatedAt: now,
});

/** The strokes a page holds: none on a page the record does not know. */
export const pageStrokes = (worksheet: Worksheet, page: number): Worksheet['pages'][number] =>
  worksheet.pages[page - 1] ?? [];

/** The worksheet with a page's ink as it is now. */
export const withPageInk = (worksheet: Worksheet, { now, page, strokes }: PageInk): Worksheet => ({
  ...worksheet,
  pages: Array.from({ length: Math.max(worksheet.pageCount, worksheet.pages.length) }, (_, index) =>
    index === page - 1 ? strokes : (worksheet.pages[index] ?? []),
  ),
  updatedAt: now,
});

/** The worksheet showing another page, kept for the next reload. */
export const withPageShown = (
  worksheet: Worksheet,
  { now, page }: { readonly now: number; readonly page: number },
): Worksheet => ({
  ...worksheet,
  pageShown: page,
  updatedAt: now,
});
