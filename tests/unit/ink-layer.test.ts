import { Jadis } from '@jadis/core';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { fileStamp } from '../../src/ink/ink-download';
import { WbInkLayer } from '../../src/ink/ink-layer';

import type { JlButton } from '@syware/jlib';
import type { WbInkSurface } from '../../src/ink/ink-surface';
import type { WbInkToolbox } from '../../src/ink/ink-toolbox';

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
  const toolbox = layer.shadowRoot?.querySelector<WbInkToolbox>('wb-ink-toolbox');
  const press = (selector: string): void => {
    toolbox?.shadowRoot?.querySelector<JlButton>(selector)?.events.emit('press');
  };
  return { layer, press, surface, toolbox };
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
    const { surface, toolbox } = await renderLayer();

    expect(toolbox?.frame.get()).toBe('none');
    expect(surface?.content.get()).toBeUndefined();
  });

  it('waits for the shared screen, then draws in its pixels', async () => {
    const size = { height: 0, width: 0 };
    const video = videoOf(size);
    const { surface, toolbox } = await renderLayer(video);
    expect(toolbox?.frame.get()).toBe('unavailable');

    Object.assign(size, { height: 900, width: 1600 });
    video.dispatchEvent(new Event('resize'));

    expect(toolbox?.frame.get()).toBe('live');
    expect(surface?.content.get()).toEqual({ height: 900, width: 1600 });
  });

  it('keeps the ink where it was when the share ends', async () => {
    const size = { height: 900, width: 1600 };
    const video = videoOf(size);
    const { surface, toolbox } = await renderLayer(video);

    Object.assign(size, { height: 0, width: 0 });
    video.dispatchEvent(new Event('emptied'));

    expect(toolbox?.frame.get()).toBe('unavailable');
    expect(surface?.content.get()).toEqual({ height: 900, width: 1600 });
  });

  it('freezes the frame under the ink, and resumes the live screen', async () => {
    const { press, surface, toolbox } = await renderLayer(videoOf({ height: 900, width: 1600 }));

    press('.freeze');
    expect(toolbox?.frame.get()).toBe('frozen');
    expect(surface?.background.get()?.size).toEqual({ height: 900, width: 1600 });

    press('.freeze');
    expect(toolbox?.frame.get()).toBe('live');
    expect(surface?.background.get()).toBeUndefined();
  });

  it('saves the frame and the ink as a PNG, at the screen’s own size, named by the date', async () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 17, 14, 30), toFake: ['Date'] });
    const sizes: number[][] = [];
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function toBlob(this: HTMLCanvasElement, done) {
      sizes.push([this.width, this.height]);
      done(new Blob(['png'], { type: 'image/png' }));
    });
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:ink', revokeObjectURL: vi.fn() }));
    const saved: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function click(this: HTMLAnchorElement) {
      saved.push(this.download);
    });
    const { press } = await renderLayer(videoOf({ height: 900, width: 1600 }));

    press('.save');

    expect(sizes).toEqual([[1600, 900]]);
    expect(saved).toEqual(['Whiteboard+ 2026-12-17 14.30.png']);
    vi.useRealTimers();
  });
});

describe('fileStamp', () => {
  it('writes the local date and time, sorted as text sorts', () => {
    expect(fileStamp(new Date(2027, 0, 5, 8, 7))).toBe('2027-01-05 08.07');
  });
});
