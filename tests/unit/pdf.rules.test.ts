import { afterEach, describe, expect, it } from 'vitest';

import { PDF_PAGE_MARGIN, PDF_RENDER_MAX_PIXELS } from '../../src/apps/pdf/pdf.constants';
import {
  annotatedFileName,
  checkWorksheetFile,
  clampPage,
  createWorksheet,
  hasPdfSignature,
  pageRenderScale,
  pageStrokes,
  pagesAround,
  withPageInk,
  withPageShown,
  worksheetTitle,
} from '../../src/apps/pdf/pdf.rules';
import { i18n } from '../../src/i18n/i18n';
import { composeViewports, fitWidth, toInk } from '../../src/ink/ink-geometry';
import { WORKSHEET_MAX_BYTES } from '../../src/services/storage/storage.constants';

import type { InkPoint, InkSize, InkViewport, Stroke } from '../../src/types/ink.types';

const A4: InkSize = { height: 842, width: 595 };

const STROKE: Stroke = { color: '#000', points: [[100, 200]], size: 2, tool: 'pen' };

const bytesOf = (text: string): ArrayBuffer => new TextEncoder().encode(text).buffer;

describe('checkWorksheetFile', () => {
  it('takes a PDF by its type or by its name, up to the size limit', () => {
    expect(checkWorksheetFile({ name: 'fiche.pdf', size: 10, type: 'application/pdf' }).ok).toBe(true);
    expect(checkWorksheetFile({ name: 'FICHE.PDF', size: 10, type: '' }).ok).toBe(true);
    expect(checkWorksheetFile({ name: 'scan', size: WORKSHEET_MAX_BYTES, type: 'application/pdf' }).ok).toBe(true);
  });

  it('refuses a file that is not a PDF, and one over the size limit', () => {
    expect(checkWorksheetFile({ name: 'photo.jpg', size: 10, type: 'image/jpeg' })).toEqual({
      error: 'notPdf',
      ok: false,
    });
    expect(checkWorksheetFile({ name: 'scan.pdf', size: WORKSHEET_MAX_BYTES + 1, type: 'application/pdf' })).toEqual({
      error: 'tooLarge',
      ok: false,
    });
  });
});

describe('hasPdfSignature', () => {
  it('finds the PDF signature at the start of the bytes, or a little after it', () => {
    expect(hasPdfSignature(bytesOf('%PDF-1.7\n…'))).toBe(true);
    expect(hasPdfSignature(bytesOf(`${' '.repeat(100)}%PDF-1.4`))).toBe(true);
  });

  it('finds none in another file', () => {
    expect(hasPdfSignature(bytesOf('PK\u0003\u0004 a zip'))).toBe(false);
    expect(hasPdfSignature(bytesOf(''))).toBe(false);
  });
});

describe('worksheetTitle', () => {
  it('drops the .pdf of a file’s name, and nothing else', () => {
    expect(worksheetTitle('Les fractions.pdf')).toBe('Les fractions');
    expect(worksheetTitle('Scan.PDF')).toBe('Scan');
    expect(worksheetTitle('notes.pdf.txt')).toBe('notes.pdf.txt');
  });
});

describe('annotatedFileName', () => {
  afterEach(async () => {
    await i18n.setLocale('fr');
  });

  it('names the PDF after the worksheet as its header shows it, "annotée", the date and time', () => {
    expect(annotatedFileName({ name: 'Fiche maths CE1.pdf', stamp: '2026-12-21 14.30' })).toBe(
      'Fiche maths CE1 annotée 2026-12-21 14.30.pdf',
    );
  });

  it('puts "-" for each character a file name cannot hold', () => {
    expect(annotatedFileName({ name: 'Maths: 3/4.pdf', stamp: '2026-12-21 14.30' })).toBe(
      'Maths- 3-4 annotée 2026-12-21 14.30.pdf',
    );
    expect(annotatedFileName({ name: 'a\\b*c?d"e<f>g|h', stamp: '2026-12-21 14.30' })).toBe(
      'a-b-c-d-e-f-g-h annotée 2026-12-21 14.30.pdf',
    );
  });

  it('says "mit Notizen" in German', async () => {
    await i18n.setLocale('de');

    expect(annotatedFileName({ name: 'Maths: 3/4.pdf', stamp: '2026-12-21 14.30' })).toBe(
      'Maths- 3-4 mit Notizen 2026-12-21 14.30.pdf',
    );
  });
});

describe('pages', () => {
  it('keeps a page within the worksheet', () => {
    expect(clampPage(3, 4)).toBe(3);
    expect(clampPage(9, 4)).toBe(4);
    expect(clampPage(0, 4)).toBe(1);
  });

  it('draws the page shown first, then the next one and the one before, within the worksheet', () => {
    expect(pagesAround(2, 4)).toEqual([2, 3, 1]);
    expect(pagesAround(1, 4)).toEqual([1, 2]);
    expect(pagesAround(4, 4)).toEqual([4, 3]);
    expect(pagesAround(1, 1)).toEqual([1]);
  });

  it('draws a page as sharp as the screen and the zoom need, never past what a canvas holds', () => {
    expect(pageRenderScale({ fittedScale: 1.5, pixelRatio: 2, size: A4, zoom: 1 })).toBe(3);
    expect(pageRenderScale({ fittedScale: 1.5, pixelRatio: 2, size: A4, zoom: 0.5 })).toBe(3);
    expect(pageRenderScale({ fittedScale: 1, pixelRatio: 1, size: A4, zoom: 2 })).toBe(2);
    const largest = pageRenderScale({ fittedScale: 2.6, pixelRatio: 2, size: A4, zoom: 4 });
    expect(A4.width * largest * A4.height * largest).toBeCloseTo(PDF_RENDER_MAX_PIXELS, -2);
  });
});

describe('worksheet record', () => {
  it('starts with no ink on any page, on its first page', () => {
    const worksheet = createWorksheet({ id: 'fiche', name: 'fiche.pdf', now: 5, pageCount: 3, picture: 'data:,' });

    expect(worksheet).toEqual({
      createdAt: 5,
      id: 'fiche',
      name: 'fiche.pdf',
      pageCount: 3,
      pageShown: 1,
      pages: [[], [], []],
      picture: 'data:,',
      updatedAt: 5,
    });
  });

  it('keeps each page’s ink apart, and the page shown', () => {
    const worksheet = createWorksheet({ id: 'fiche', name: 'fiche.pdf', now: 1, pageCount: 3, picture: '' });

    const inked = withPageShown(withPageInk(worksheet, { now: 2, page: 2, strokes: [STROKE] }), { now: 3, page: 2 });

    expect(pageStrokes(inked, 1)).toEqual([]);
    expect(pageStrokes(inked, 2)).toEqual([STROKE]);
    expect(pageStrokes(inked, 3)).toEqual([]);
    expect(pageStrokes(inked, 9)).toEqual([]);
    expect([inked.pageShown, inked.updatedAt]).toEqual([2, 3]);
    expect(pageStrokes(worksheet, 2)).toEqual([]);
  });
});

describe('page units', () => {
  /** Where a point of the page lands on the pane, in CSS pixels: the page fitted to the pane, seen through the zoom. */
  const viewportFor = ({ paneWidth, zoom }: { readonly paneWidth: number; readonly zoom: number }): InkViewport =>
    composeViewports(fitWidth(A4, { box: { height: 700, width: paneWidth }, margin: PDF_PAGE_MARGIN }), {
      left: 0,
      scale: zoom,
      top: 0,
    });

  const onScreen = (viewport: InkViewport, [x, y]: InkPoint): InkPoint => [
    x * viewport.scale + viewport.left,
    y * viewport.scale + viewport.top,
  ];

  it('fits the page to the pane’s width within its margins, from under the header', () => {
    const viewport = fitWidth(A4, { box: { height: 900, width: 1238 }, margin: PDF_PAGE_MARGIN });

    expect(viewport).toEqual({ left: PDF_PAGE_MARGIN.side, scale: 2, top: PDF_PAGE_MARGIN.top });
  });

  it('keeps a stroke on the same word in a full pane, a split one, and zoomed in', () => {
    const word: InkPoint = [120, 300];
    const views = [
      { paneWidth: 1600, zoom: 1 },
      { paneWidth: 800, zoom: 1 },
      { paneWidth: 1600, zoom: 2 },
      { paneWidth: 800, zoom: 0.5 },
    ].map(viewportFor);

    // Where the teacher taps the word in each pane, the ink lands on the same point of the page.
    views.forEach((viewport) => {
      const [x, y] = toInk(viewport, onScreen(viewport, word));
      expect(x).toBeCloseTo(word[0]);
      expect(y).toBeCloseTo(word[1]);
    });
    // And a narrower pane shows the page, and the word, smaller: the ink is in the page's units, not the screen's.
    const [full, split] = views;
    expect(full && split && onScreen(split, word)[0] < onScreen(full, word)[0]).toBe(true);
  });
});
