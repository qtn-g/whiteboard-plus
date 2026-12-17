import { Jadis } from '@jadis/core';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { WbWhiteboardApp } from '../../src/apps/whiteboard/whiteboard-app';
import { DEFAULT_INK_SETTINGS } from '../../src/ink/ink.constants';
import { inkTargets } from '../../src/services/ink-target/ink-target.service';
import { pointer } from './support/pointer';

import type { WbInkSurface } from '../../src/ink/ink-surface';

describe('wb-whiteboard-app', () => {
  const attachment = new AbortController();

  beforeAll(() => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  });

  afterEach(() => {
    attachment.abort();
    inkTargets.choose(DEFAULT_INK_SETTINGS);
    document.body.replaceChildren();
  });

  it('draws with the colour chosen in the dock, and undoes from it', async () => {
    const app = document.body.appendChild(new WbWhiteboardApp());
    await Jadis.settled();
    const surface = app.shadowRoot?.querySelector<WbInkSurface>('wb-ink-surface');
    const canvas = surface?.shadowRoot?.querySelector('.live');
    if (!canvas) {
      throw new Error('No canvas to draw on.');
    }
    inkTargets.attach(app, { signal: attachment.signal });

    inkTargets.choose({ color: 'blue' });
    pointer(canvas).down([10, 10]);
    pointer(canvas).up([10, 10]);

    expect(surface?.strokes()[0]?.color).toBe('#1d4ed8');
    expect(inkTargets.current().target).toEqual({
      canRedo: false,
      canUndo: true,
      frame: 'none',
      isEmpty: false,
      page: { background: 'dots', hasSetSquare: false },
      zoom: 1,
    });
    inkTargets.run('undo');
    expect(surface?.strokes()).toEqual([]);
    expect(inkTargets.current().target?.canRedo).toBe(true);
  });
});
