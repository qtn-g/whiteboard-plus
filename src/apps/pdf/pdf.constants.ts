import { CANVAS_MAX_PIXELS } from '../../shared.constants';

import type { InkPageMargin } from '../../types/ink.types';

export const PDF_APP_ID = 'pdf';

export const PDF_ICON = 'file-text';

/** The icon names the worksheets' controls write. */
export const PDF_CONTROL_ICON = {
  list: 'files',
  next: 'chevron-right',
  open: 'file-up',
  previous: 'chevron-left',
  remove: 'trash-2',
  saveDocument: 'file-down',
  savePage: 'image',
} as const;

/** What the file picker offers: PDFs only. */
export const PDF_ACCEPT = 'application/pdf,.pdf';

export const PDF_MIME_TYPE = 'application/pdf';

export const PDF_EXTENSION = '.pdf';

/** The characters a file name cannot hold on the Mac, Windows or a USB key, each made a "-" in a saved file's name. */
export const FILE_NAME_FORBIDDEN = /[/\\:*?"<>|]/gu;

export const FILE_NAME_REPLACEMENT = '-';

/** What a PDF file starts with, within its first kilobyte: some carry a few bytes before it. */
export const PDF_SIGNATURE = '%PDF-';

export const PDF_SIGNATURE_SEARCH_BYTES = 1024;

/** What a drag from the Finder carries, among its types. */
export const DRAGGED_FILES_TYPE = 'Files';

/**
 * The room round a page fitted to its pane's width, in CSS pixels: the pane's header above it, a strip of the grey
 * ground on either side.
 */
export const PDF_PAGE_MARGIN: InkPageMargin = { side: 24, top: 96 };

/** The list's picture of a worksheet, its first page this wide in pixels: sharp on a Retina tile. */
export const PDF_PICTURE_WIDTH = 360;

/** The most pixels a page's canvas holds: a zoomed page sharpens up to this, then scales. */
export const PDF_RENDER_MAX_PIXELS = CANVAS_MAX_PIXELS;

/** How much sharper than the page shown a new render must be to be worth drawing again. */
export const PDF_RENDER_SCALE_TOLERANCE = 0.1;

/** How long the view rests before the page is drawn again sharper, in milliseconds: not at each step of a pinch. */
export const PDF_SHARPEN_DELAY_MS = 250;

/** The previous and next buttons' icons, in CSS pixels: big enough for a finger at the board. */
export const PDF_NAV_ICON_SIZE = 36;

/** The icons of the two choices of "Enregistrer", as big as their names read from the back of the room. */
export const PDF_EXPORT_ICON_SIZE = 36;

/** The bin beside a worksheet's name. */
export const PDF_REMOVE_ICON_SIZE = 22;

export const BYTES_PER_MEGABYTE = 1024 * 1024;
