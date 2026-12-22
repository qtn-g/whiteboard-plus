import type { WbInkSurface } from '../../src/ink/ink-surface';
import type { InkHistory } from '../../src/types/ink.types';

/** A surface on the page, the canvas a finger draws on, and the changes of its ink so far. */
export interface RenderedSurface {
  readonly surface: WbInkSurface;
  readonly canvas: HTMLCanvasElement;
  readonly changes: InkHistory[];
}
