import type { InkFrameSource } from '../types/ink.types';

/** Whether an app's element has a picture the ink layer can freeze and save. */
export const hasInkFrame = (element: HTMLElement): element is HTMLElement & InkFrameSource =>
  'inkFrame' in element && typeof element.inkFrame === 'function';
