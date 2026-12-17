import { Jadis } from '@jadis/core';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { WbInkSurface } from '../../src/ink/ink-surface';
import { pointer } from './support/pointer';

import type { InkHistory } from '../../src/types/ink.types';

const renderSurface = async (): Promise<{
  surface: WbInkSurface;
  canvas: HTMLCanvasElement;
  changes: InkHistory[];
}> => {
  const surface = document.body.appendChild(new WbInkSurface());
  await Jadis.settled();
  const changes: InkHistory[] = [];
  surface.events.register('change', (history) => changes.push(history));
  const canvas = surface.shadowRoot?.querySelector<HTMLCanvasElement>('.live');
  if (!canvas) {
    throw new Error('The surface has no live canvas.');
  }
  return { canvas, changes, surface };
};

describe('wb-ink-surface', () => {
  beforeAll(() => {
    // jsdom draws nothing: the surface skips painting without a 2D context.
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  });

  afterEach(() => {
    document.body.replaceChildren();
  });

  it('draws a stroke from a finger down, along, and up, as one change', async () => {
    const { canvas, changes, surface } = await renderSurface();
    const finger = pointer(canvas);

    finger.down([10, 10]);
    finger.move([20, 10], [30, 12]);
    finger.up([30, 12]);

    expect(changes).toHaveLength(1);
    expect(surface.strokes().map((stroke) => stroke.points)).toEqual([
      [
        [10, 10],
        [20, 10],
        [30, 12],
      ],
    ]);
  });

  it('draws with the settings it is given', async () => {
    const { canvas, surface } = await renderSurface();
    surface.settings = { color: 'red', tool: 'highlighter', width: 'thick' };

    pointer(canvas).down([5, 5]);
    pointer(canvas).up([5, 5]);

    expect(surface.strokes()[0]).toMatchObject({ color: '#dc2626', tool: 'highlighter' });
  });

  it('leaves nothing when the system cancels the gesture', async () => {
    const { canvas, changes, surface } = await renderSurface();
    const finger = pointer(canvas);

    finger.down([10, 10]);
    finger.move([40, 10]);
    finger.cancel([40, 10]);

    expect(surface.strokes()).toEqual([]);
    expect(changes).toEqual([]);
  });

  it('draws one stroke at a time: a second finger draws nothing', async () => {
    const { canvas, surface } = await renderSurface();
    const first = pointer(canvas);
    const second = pointer(canvas, { id: 2, primary: false });

    first.down([10, 10]);
    second.down([100, 100]);
    second.move([120, 100]);
    second.up([120, 100]);
    first.move([20, 10]);
    first.up([20, 10]);

    expect(surface.strokes()).toHaveLength(1);
    expect(surface.strokes()[0]?.points).toEqual([
      [10, 10],
      [20, 10],
    ]);
  });

  it('erases the strokes the eraser crosses', async () => {
    const { canvas, surface } = await renderSurface();
    const finger = pointer(canvas);
    finger.down([0, 50]);
    finger.move([100, 50]);
    finger.up([100, 50]);
    finger.down([0, 200]);
    finger.move([100, 200]);
    finger.up([100, 200]);
    surface.settings = { ...surface.settings, tool: 'eraser' };

    finger.down([50, 30]);
    finger.move([50, 60]);
    finger.up([50, 60]);

    expect(surface.strokes().map((stroke) => stroke.points[0])).toEqual([[0, 200]]);
  });

  it('undoes, redoes and clears', async () => {
    const { canvas, surface } = await renderSurface();
    pointer(canvas).down([1, 1]);
    pointer(canvas).up([1, 1]);

    surface.undo();
    expect(surface.strokes()).toEqual([]);
    surface.redo();
    expect(surface.strokes()).toHaveLength(1);
    surface.clear();
    expect(surface.strokes()).toEqual([]);
    surface.undo();
    expect(surface.strokes()).toHaveLength(1);
  });

  it('ends the stroke where it was when the pointer comes up out of sight', async () => {
    const { canvas, surface } = await renderSurface();
    const finger = pointer(canvas);

    finger.down([10, 10]);
    finger.move([20, 10]);
    finger.hover([80, 80]);
    finger.hover([90, 90]);

    expect(surface.strokes().map((stroke) => stroke.points)).toEqual([
      [
        [10, 10],
        [20, 10],
      ],
    ]);
    finger.down([50, 50]);
    finger.up([50, 50]);
    expect(surface.strokes()).toHaveLength(2);
  });

  it('ends the stroke when the browser takes the pointer away, and draws again at the next touch', async () => {
    const { canvas, surface } = await renderSurface();
    const finger = pointer(canvas);

    finger.down([10, 10]);
    finger.move([20, 10]);
    finger.lose([20, 10]);
    finger.down([50, 50]);
    finger.up([50, 50]);

    expect(surface.strokes()).toHaveLength(2);
  });

  it('draws again at the new pixel density when the window moves to another screen', async () => {
    const changes: Array<() => void> = [];
    vi.stubGlobal('matchMedia', () => ({
      addEventListener: (_type: string, listener: () => void) => changes.push(listener),
    }));
    const { surface } = await renderSurface();
    Object.defineProperty(surface, 'clientWidth', { configurable: true, value: 100 });
    Object.defineProperty(surface, 'clientHeight', { configurable: true, value: 50 });
    vi.stubGlobal('devicePixelRatio', 2);

    changes.forEach((change) => {
      change();
    });

    expect(surface.shadowRoot?.querySelector('canvas')?.width).toBe(200);
    vi.unstubAllGlobals();
  });

  it('scales the whole history, a stroke kept by several steps staying one stroke', async () => {
    const { canvas, surface } = await renderSurface();
    pointer(canvas).down([10, 20]);
    pointer(canvas).up([10, 20]);
    pointer(canvas).down([30, 40]);
    pointer(canvas).up([30, 40]);

    surface.rescale(2);
    surface.undo();

    expect(surface.strokes().map((stroke) => stroke.points)).toEqual([[[20, 40]]]);
  });

  it('keeps the page from selecting text under a stroke', async () => {
    const { canvas } = await renderSurface();
    const down = new PointerEvent('pointerdown', {
      bubbles: true,
      button: 0,
      buttons: 1,
      cancelable: true,
      isPrimary: true,
    });

    canvas.dispatchEvent(down);

    expect(down.defaultPrevented).toBe(true);
  });
});
