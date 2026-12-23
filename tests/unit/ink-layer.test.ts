import { Jadis } from '@jadis/core';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { DEFAULT_INK_SETTINGS } from '../../src/ink/ink.constants';
import { fileStamp } from '../../src/ink/ink-download';
import { WbInkLayer } from '../../src/ink/ink-layer';
import { pointer } from './support/pointer';

import type { WbInkSurface } from '../../src/ink/ink-surface';
import type { InkCommand } from '../../src/types/ink-target.types';

/** A video as the screen app shows it: jsdom plays nothing, so its size is set by hand. */
const videoOf = (size: { width: number; height: number }): HTMLVideoElement => {
  const video = document.createElement('video');
  Object.defineProperty(video, 'videoWidth', { configurable: true, get: () => size.width });
  Object.defineProperty(video, 'videoHeight', { configurable: true, get: () => size.height });
  return video;
};

const renderLayer = async (video?: HTMLVideoElement) => {
  const layer = new WbInkLayer();
  layer.frameSource = video ? { inkFrame: () => video } : undefined;
  document.body.append(layer);
  await Jadis.settled();
  const surface = layer.shadowRoot?.querySelector<WbInkSurface>('wb-ink-surface');
  // What the dock asks of the focused pane's ink, and what it shows of it.
  const run = (command: InkCommand): void => layer.runInk(command);
  const frame = (): string => layer.inkState().frame;
  return { frame, layer, run, surface };
};

describe('wb-ink-layer', () => {
  beforeAll(() => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.replaceChildren();
  });

  it('offers no freeze and no save over an app without a picture, and draws in CSS pixels', async () => {
    const { frame, surface } = await renderLayer();

    expect(frame()).toBe('none');
    expect(surface?.content.get()).toBeUndefined();
  });

  it('waits for the shared screen, then draws in its pixels', async () => {
    const size = { height: 0, width: 0 };
    const video = videoOf(size);
    const { frame, surface } = await renderLayer(video);
    expect(frame()).toBe('unavailable');

    Object.assign(size, { height: 900, width: 1600 });
    video.dispatchEvent(new Event('resize'));

    expect(frame()).toBe('live');
    expect(surface?.content.get()).toEqual({ height: 900, width: 1600 });
  });

  it('keeps the ink where it was when the share ends', async () => {
    const size = { height: 900, width: 1600 };
    const video = videoOf(size);
    const { frame, surface } = await renderLayer(video);

    Object.assign(size, { height: 0, width: 0 });
    video.dispatchEvent(new Event('emptied'));

    expect(frame()).toBe('unavailable');
    expect(surface?.content.get()).toEqual({ height: 900, width: 1600 });
  });

  it('freezes the frame under the ink, and resumes the live screen', async () => {
    const { frame, run, surface } = await renderLayer(videoOf({ height: 900, width: 1600 }));

    run('freeze');
    expect(frame()).toBe('frozen');
    expect(surface?.background.get()?.size).toEqual({ height: 900, width: 1600 });

    run('unfreeze');
    expect(frame()).toBe('live');
    expect(surface?.background.get()).toBeUndefined();
  });

  it('saves the frame and the ink as a PNG within the tap, at the screen’s own size, named by the date', async () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 17, 14, 30), toFake: ['Date'] });
    const sizes: number[][] = [];
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(function toDataURL(this: HTMLCanvasElement) {
      sizes.push([this.width, this.height]);
      return 'data:image/png;base64,';
    });
    const saved: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function click(this: HTMLAnchorElement) {
      saved.push(this.download);
    });
    const { run } = await renderLayer(videoOf({ height: 900, width: 1600 }));

    run('save');

    // Synchronous: Safari downloads only from within the tap.
    expect(sizes).toEqual([[1600, 900]]);
    expect(saved).toEqual(['Whiteboard+ 2026-12-17 14.30.png']);
    vi.useRealTimers();
  });

  it('keeps the ink on the same picture when the screen is captured at twice its pixels', async () => {
    const size = { height: 900, width: 1600 };
    const video = videoOf(size);
    const { surface } = await renderLayer(video);
    const canvas = surface?.shadowRoot?.querySelector('.live');
    if (!canvas) {
      throw new Error('No canvas to draw on.');
    }
    // jsdom lays nothing out: the surface is 0 × 0, so its ink lands in the picture's own pixels from (0, 0).
    pointer(canvas).down([100, 50]);
    pointer(canvas).up([100, 50]);
    const before = surface?.strokes()[0];

    Object.assign(size, { height: 1800, width: 3200 });
    video.dispatchEvent(new Event('resize'));

    expect(surface?.strokes()[0]?.points).toEqual(before?.points.map(([x, y]) => [x * 2, y * 2]));
    expect(surface?.strokes()[0]?.size).toBe((before?.size ?? 0) * 2);
  });

  it('leaves the ink alone when the screen changes shape: another picture', async () => {
    const size = { height: 900, width: 1600 };
    const video = videoOf(size);
    const { surface } = await renderLayer(video);
    const canvas = surface?.shadowRoot?.querySelector('.live');
    if (!canvas) {
      throw new Error('No canvas to draw on.');
    }
    pointer(canvas).down([100, 50]);
    pointer(canvas).up([100, 50]);
    const before = surface?.strokes();

    Object.assign(size, { height: 900, width: 1200 });
    video.dispatchEvent(new Event('resize'));

    expect(surface?.strokes()).toBe(before);
  });

  it('masks the live screen around a frozen frame', async () => {
    const { run, surface } = await renderLayer(videoOf({ height: 900, width: 1600 }));

    run('freeze');
    expect(surface?.classList.contains('frozen')).toBe(true);
    run('unfreeze');
    expect(surface?.classList.contains('frozen')).toBe(false);
  });

  it('lets the app take the taps while there is nothing to draw on and nothing drawn', async () => {
    const size = { height: 0, width: 0 };
    const video = videoOf(size);
    const { layer } = await renderLayer(video);
    expect(layer.classList.contains('idle')).toBe(true);
    expect(layer.hasInk()).toBe(false);

    Object.assign(size, { height: 900, width: 1600 });
    video.dispatchEvent(new Event('loadedmetadata'));

    expect(layer.classList.contains('idle')).toBe(false);
  });

  it('tells its app when the frame is frozen or let go, not at each stroke', async () => {
    const { layer, run, surface } = await renderLayer(videoOf({ height: 900, width: 1600 }));
    const modes: string[] = [];
    layer.events.register('frameChange', (mode) => modes.push(mode));
    const canvas = surface?.shadowRoot?.querySelector('.live');
    if (!canvas) {
      throw new Error('No canvas to draw on.');
    }

    pointer(canvas).down([100, 50]);
    pointer(canvas).up([100, 50]);
    run('freeze');
    pointer(canvas).down([200, 50]);
    pointer(canvas).up([200, 50]);
    run('unfreeze');

    expect(modes).toEqual(['frozen', 'live']);
  });

  it('rubs out part of the ink over a frozen frame, and leaves the frame under it', async () => {
    const { layer, run, surface } = await renderLayer(videoOf({ height: 900, width: 1600 }));
    const canvas = surface?.shadowRoot?.querySelector('.live');
    if (!canvas) {
      throw new Error('No canvas to draw on.');
    }
    run('freeze');
    const frame = surface?.background.get();
    pointer(canvas).down([100, 50]);
    pointer(canvas).move([300, 50]);
    pointer(canvas).up([300, 50]);

    layer.useInkSettings({ ...DEFAULT_INK_SETTINGS, eraser: 'part', tool: 'eraser' });
    pointer(canvas).down([200, 0]);
    pointer(canvas).move([200, 100]);
    pointer(canvas).up([200, 100]);

    expect(surface?.strokes()).toHaveLength(2);
    expect(surface?.background.get()).toBe(frame);
    expect(layer.inkState().frame).toBe('frozen');
  });

  describe('with "Sélection"', () => {
    /** A line drawn over the screen, from 100 to 300 along y 50, then selected with a loop round it. */
    const selectALine = async (video: HTMLVideoElement) => {
      const rendered = await renderLayer(video);
      const canvas = rendered.surface?.shadowRoot?.querySelector('.live');
      if (!canvas) {
        throw new Error('No canvas to draw on.');
      }
      const finger = pointer(canvas);
      finger.down([100, 50]);
      finger.move([300, 50]);
      finger.up([300, 50]);
      rendered.layer.useInkSettings({ ...DEFAULT_INK_SETTINGS, tool: 'select' });
      finger.down([80, 30]);
      finger.move([320, 30], [320, 70], [80, 70]);
      finger.up([80, 70]);
      return { ...rendered, finger };
    };

    it('moves the selection over a frozen frame, within the picture, and recolours it, the frame left as it is', async () => {
      const { finger, layer, run, surface } = await selectALine(videoOf({ height: 900, width: 1600 }));
      run('freeze');
      const frame = surface?.background.get();

      finger.down([200, 50]);
      finger.move([5000, 5000]);
      finger.up([5000, 5000]);
      surface?.shadowRoot?.querySelector<HTMLButtonElement>('.colors [aria-label="Rouge"]')?.click();

      // The frame's right and bottom edges, 3 + 8 pixels off the line, stop at the picture's.
      expect(surface?.strokes()[0]?.points.at(-1)).toEqual([1600 - 11, 900 - 11]);
      expect(surface?.strokes()[0]?.color).toBe('#dc2626');
      expect(surface?.background.get()).toBe(frame);
      expect(layer.inkState().canUndo).toBe(true);
    });

    it('lets go of the selection when the screen is captured at another size, and when the dock drives another ink', async () => {
      const size = { height: 900, width: 1600 };
      const video = videoOf(size);
      const { finger, layer, surface } = await selectALine(video);
      expect(surface?.selectedStrokes()).toHaveLength(1);

      Object.assign(size, { height: 1800, width: 3200 });
      video.dispatchEvent(new Event('resize'));
      expect(surface?.selectedStrokes()).toEqual([]);

      finger.down([400, 100]);
      finger.up([400, 100]);
      expect(surface?.selectedStrokes()).toHaveLength(1);
      layer.releaseInk();
      expect(surface?.selectedStrokes()).toEqual([]);
    });
  });

  it('holds ink once something is drawn, or a frame frozen', async () => {
    const { layer, run } = await renderLayer(videoOf({ height: 900, width: 1600 }));
    expect(layer.hasInk()).toBe(false);

    run('freeze');

    expect(layer.hasInk()).toBe(true);
  });
});

describe('fileStamp', () => {
  it('writes the local date and time, sorted as text sorts', () => {
    expect(fileStamp(new Date(2027, 0, 5, 8, 7))).toBe('2027-01-05 08.07');
  });
});
