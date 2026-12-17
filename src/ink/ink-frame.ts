import type { InkHolder, InkLossAsker } from '../types/ink.types';
import type { InkTarget } from '../types/ink-target.types';

/** Whether an app's element holds ink of its own, such as the whiteboard. */
export const holdsInk = (element: HTMLElement): element is HTMLElement & InkHolder =>
  'hasInk' in element && typeof element.hasInk === 'function';

/** Whether an app's element asks in its own words before its ink is lost, such as the shared screen. */
export const asksInkLoss = (element: HTMLElement): element is HTMLElement & InkLossAsker =>
  'inkLossQuestion' in element && typeof element.inkLossQuestion === 'function';

/** Whether an app's element is ink the dock can drive, such as the whiteboard's board. */
export const isInkTarget = (element: HTMLElement): element is HTMLElement & InkTarget =>
  'runInk' in element && typeof element.runInk === 'function';
