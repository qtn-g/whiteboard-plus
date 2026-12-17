import { PDF_RENDER_SCALE_TOLERANCE } from './pdf.constants';

import type { DrawnPage, PageRenderRequest, PageRenders, PendingPage } from '../../types/page-renders.types';
import type { PdfDocument } from '../../types/pdf.types';

/** Whether a page drawn at one scale is sharp enough for another: not worth drawing again for a little more. */
const isSharpEnough = (drawnScale: number, wanted: number): boolean =>
  wanted <= drawnScale * (1 + PDF_RENDER_SCALE_TOLERANCE);

/** A canvas let go gives its memory back at once: Safari counts every canvas against one budget. */
const release = (canvas: HTMLCanvasElement): void => {
  canvas.width = 0;
  canvas.height = 0;
};

/** Draws a worksheet's pages as they are asked for, and keeps them while they may show. */
export const createPageRenders = (document: PdfDocument): PageRenders => {
  const drawn = new Map<number, DrawnPage>();
  const pending = new Map<number, PendingPage>();

  const start = ({ pageNumber, scale }: PageRenderRequest): Promise<HTMLCanvasElement | undefined> => {
    pending.get(pageNumber)?.controller.abort();
    const controller = new AbortController();
    const promise = document.renderPage({ pageNumber, scale, signal: controller.signal }).then((rendered) => {
      if (pending.get(pageNumber)?.controller !== controller) {
        return rendered.ok ? rendered.value : undefined;
      }
      pending.delete(pageNumber);
      if (!rendered.ok) {
        return undefined;
      }
      drawn.set(pageNumber, { canvas: rendered.value, scale });
      return rendered.value;
    });
    pending.set(pageNumber, { controller, promise, scale });
    return promise;
  };

  const forget = (pageNumber: number): void => {
    pending.get(pageNumber)?.controller.abort();
    pending.delete(pageNumber);
    const page = drawn.get(pageNumber);
    drawn.delete(pageNumber);
    if (page) {
      release(page.canvas);
    }
  };

  return {
    clear: () => {
      [...new Set([...drawn.keys(), ...pending.keys()])].forEach(forget);
    },
    drawn: (pageNumber) => drawn.get(pageNumber)?.canvas,
    keep: (pageNumbers) => {
      [...new Set([...drawn.keys(), ...pending.keys()])]
        .filter((pageNumber) => !pageNumbers.includes(pageNumber))
        .forEach(forget);
    },
    render: (request) => {
      const page = drawn.get(request.pageNumber);
      if (page && isSharpEnough(page.scale, request.scale)) {
        return Promise.resolve(page.canvas);
      }
      const waiting = pending.get(request.pageNumber);
      if (waiting && isSharpEnough(waiting.scale, request.scale)) {
        return waiting.promise;
      }
      return start(request);
    },
  };
};
