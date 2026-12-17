/** A page to draw at a scale, as sharp as it asks or sharper. */
export interface PageRenderRequest {
  readonly pageNumber: number;
  readonly scale: number;
}

/**
 * A worksheet's pages drawn on canvases, kept while they may show: the one shown and its neighbours. A page drawn at a
 * scale is drawn again only for a sharper one.
 */
export interface PageRenders {
  /** The page's canvas at that scale or sharper, once drawn. None: it failed, or was let go first. */
  render(request: PageRenderRequest): Promise<HTMLCanvasElement | undefined>;
  /** The page's canvas drawn last, at once, if there is one: what "Save" draws from, within the tap. */
  drawn(pageNumber: number): HTMLCanvasElement | undefined;
  /** Lets go of every page but these, and stops drawing them. */
  keep(pageNumbers: readonly number[]): void;
  /** Lets go of every page. */
  clear(): void;
}

/** A page drawn, at the scale it was drawn at. */
export interface DrawnPage {
  readonly scale: number;
  readonly canvas: HTMLCanvasElement;
}

/** A page being drawn, until its controller aborts. */
export interface PendingPage {
  readonly scale: number;
  readonly controller: AbortController;
  readonly promise: Promise<HTMLCanvasElement | undefined>;
}
