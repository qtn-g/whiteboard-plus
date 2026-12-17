import { Jadis } from '@jadis/core';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { WbWhiteboardApp } from '../../src/apps/whiteboard/whiteboard-app';
import { pointer } from './support/pointer';

import type { JlButton } from '@syware/jlib';
import type { WbInkSurface } from '../../src/ink/ink-surface';
import type { WbInkToolbox } from '../../src/ink/ink-toolbox';

describe('wb-whiteboard-app', () => {
  beforeAll(() => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  });

  afterEach(() => {
    document.body.replaceChildren();
  });

  it('draws with the toolbox’s colour, and undoes from it', async () => {
    const app = document.body.appendChild(new WbWhiteboardApp());
    await Jadis.settled();
    const surface = app.shadowRoot?.querySelector<WbInkSurface>('wb-ink-surface');
    const toolbox = app.shadowRoot?.querySelector<WbInkToolbox>('wb-ink-toolbox');
    const canvas = surface?.shadowRoot?.querySelector('.live');
    const button = (selector: string): JlButton | null | undefined =>
      toolbox?.shadowRoot?.querySelector<JlButton>(selector);
    const blue = [...(toolbox?.shadowRoot?.querySelectorAll<HTMLButtonElement>('.swatch') ?? [])].find(
      (swatch) => swatch.getAttribute('aria-label') === 'Bleu',
    );
    if (!canvas) {
      throw new Error('No canvas to draw on.');
    }

    blue?.click();
    pointer(canvas).down([10, 10]);
    pointer(canvas).up([10, 10]);

    expect(surface?.strokes()[0]?.color).toBe('#1d4ed8');
    expect(button('.undo')?.disabled.get()).toBe(false);
    button('.undo')?.events.emit('press');
    expect(surface?.strokes()).toEqual([]);
    expect(button('.redo')?.disabled.get()).toBe(false);
  });
});
