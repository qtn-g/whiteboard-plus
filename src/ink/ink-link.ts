import { canRedo, canUndo } from './ink-history';

import type { WbInkSurface } from './ink-surface';
import type { WbInkToolbox } from './ink-toolbox';

/**
 * Joins a toolbox to the surface it draws on: the toolbox's choices and commands go to the surface, the surface's
 * history comes back as what undo, redo and clear can do. Call it once, from the template that creates both: the
 * listeners last as long as the two elements.
 */
export const linkToolbox = (surface: WbInkSurface, toolbox: WbInkToolbox): void => {
  surface.settings = toolbox.settings.get();
  toolbox.events.register('settings', (settings) => {
    surface.settings = settings;
  });
  toolbox.events.register('undo', () => surface.undo());
  toolbox.events.register('redo', () => surface.redo());
  toolbox.events.register('clear', () => surface.clear());
  surface.events.register('change', (history) => {
    toolbox.canUndo.set(canUndo(history));
    toolbox.canRedo.set(canRedo(history));
    toolbox.isEmpty.set(history.strokes.length === 0);
  });
};
