import { describe, expect, it, vi } from 'vitest';

import { createPageRenders } from '../../src/apps/pdf/page-renders';

import type { PdfDocument, PdfPageRender } from '../../src/types/pdf.types';

/** A PDF whose pages draw at once, on canvases as wide as their scale: what each render was asked is kept. */
const fakeDocument = (): { document: PdfDocument; renders: PdfPageRender[] } => {
  const renders: PdfPageRender[] = [];
  const document: PdfDocument = {
    close: vi.fn(),
    pageCount: 5,
    pagePicture: () => Promise.resolve({ ok: true, value: 'data:,' }),
    pageSize: () => Promise.resolve({ ok: true, value: { height: 842, width: 595 } }),
    renderPage: (render) => {
      renders.push(render);
      const canvas = window.document.createElement('canvas');
      canvas.width = Math.round(100 * render.scale);
      return Promise.resolve(render.signal.aborted ? { error: 'cancelled', ok: false } : { ok: true, value: canvas });
    },
  };
  return { document, renders };
};

describe('page renders', () => {
  it('draws a page once, and again only for a sharper one', async () => {
    const { document, renders } = fakeDocument();
    const pages = createPageRenders(document);

    const first = await pages.render({ pageNumber: 2, scale: 2 });
    const again = await pages.render({ pageNumber: 2, scale: 1.5 });
    const sharper = await pages.render({ pageNumber: 2, scale: 4 });

    expect(again).toBe(first);
    expect(sharper?.width).toBe(400);
    expect(renders.map((render) => [render.pageNumber, render.scale])).toEqual([
      [2, 2],
      [2, 4],
    ]);
    expect(pages.drawn(2)).toBe(sharper);
  });

  it('lets go of the pages that no longer show, their canvases emptied', async () => {
    const { document } = fakeDocument();
    const pages = createPageRenders(document);
    const kept = await pages.render({ pageNumber: 3, scale: 1 });
    const dropped = await pages.render({ pageNumber: 1, scale: 1 });

    pages.keep([2, 3, 4]);

    expect(pages.drawn(3)).toBe(kept);
    expect(pages.drawn(1)).toBeUndefined();
    expect(dropped?.width).toBe(0);
  });

  it('stops drawing a page let go before it is drawn', async () => {
    const { document, renders } = fakeDocument();
    const pages = createPageRenders(document);

    const pending = pages.render({ pageNumber: 5, scale: 1 });
    pages.clear();

    expect(renders[0]?.signal.aborted).toBe(true);
    await pending;
    expect(pages.drawn(5)).toBeUndefined();
  });
});
