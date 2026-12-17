import type { InkFrameSource, InkHolder } from '../types/ink.types';
import type { InkTarget } from '../types/ink-target.types';

/** Whether an app's element has a picture the ink layer can freeze and save. */
export const hasInkFrame = (element: HTMLElement): element is HTMLElement & InkFrameSource =>
  'inkFrame' in element && typeof element.inkFrame === 'function';

/** Whether an app's element holds ink of its own, such as the whiteboard. */
export const holdsInk = (element: HTMLElement): element is HTMLElement & InkHolder =>
  'hasInk' in element && typeof element.hasInk === 'function';

/** Whether an app's element is ink the dock can drive, such as the whiteboard's board. */
export const isInkTarget = (element: HTMLElement): element is HTMLElement & InkTarget =>
  'runInk' in element && typeof element.runInk === 'function';
