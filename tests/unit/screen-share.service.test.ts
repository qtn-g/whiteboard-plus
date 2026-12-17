import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createScreenShareService } from '../../src/services/screen-share/screen-share.service';
import { fakeDevices, refusing, sharing } from './support/fake-capture';

import type { ScreenShareService } from '../../src/types/screen-share.types';
import type { FakeStream } from './support/fake-capture';

describe('screen-share service', () => {
  let controller = new AbortController();

  beforeEach(() => {
    controller = new AbortController();
  });

  afterEach(() => controller.abort());

  const listen = (service: ScreenShareService<FakeStream>): { started: FakeStream[]; ended: number } => {
    const heard: { started: FakeStream[]; ended: number } = { ended: 0, started: [] };
    service.bus.register('started', (stream) => heard.started.push(stream), controller.signal);
    service.bus.register(
      'ended',
      () => {
        heard.ended += 1;
      },
      controller.signal,
    );
    return heard;
  };

  it('captures a window without sound or its own tab, and announces it', async () => {
    const devices = fakeDevices(sharing);
    const service = createScreenShareService(() => devices);
    const heard = listen(service);

    const result = await service.start();

    expect(devices.getDisplayMedia).toHaveBeenCalledWith({
      audio: false,
      selfBrowserSurface: 'exclude',
      surfaceSwitching: 'include',
      video: { displaySurface: 'window' },
    });
    expect(result.ok && result.value).toBe(service.current());
    expect(heard.started).toEqual([service.current()]);
    expect(service.hasShared()).toBe(true);
  });

  it('asks for any video where the browser cannot choose the surface', async () => {
    const devices = fakeDevices(sharing, {});
    const service = createScreenShareService(() => devices);

    await service.start();

    expect(devices.getDisplayMedia.mock.calls[0]?.[0].video).toBe(true);
  });

  it('never captures twice: a start while sharing, or while a capture is under way, gives the same stream', async () => {
    const devices = fakeDevices(sharing);
    const service = createScreenShareService(() => devices);

    const [first, second] = await Promise.all([service.start(), service.start()]);
    const third = await service.start();

    expect(devices.getDisplayMedia).toHaveBeenCalledTimes(1);
    expect(first).toEqual(second);
    expect(third).toEqual(first);
  });

  it('ends when the browser stops the capture, and stops its tracks', async () => {
    const service = createScreenShareService(() => fakeDevices(sharing));
    const heard = listen(service);
    await service.start();
    const stream = service.current();

    stream?.track.end();

    expect(service.current()).toBeUndefined();
    expect(stream?.track.isStopped).toBe(true);
    expect(heard.ended).toBe(1);
  });

  it('stops once, and hears nothing more from the stopped tracks', async () => {
    const service = createScreenShareService(() => fakeDevices(sharing));
    const heard = listen(service);
    await service.start();
    const stream = service.current();

    service.stop();
    service.stop();
    stream?.track.end();

    expect(stream?.track.isStopped).toBe(true);
    expect(heard.ended).toBe(1);
  });

  it('captures again after a stop', async () => {
    const devices = fakeDevices(sharing);
    const service = createScreenShareService(() => devices);
    await service.start();
    service.stop();

    const result = await service.start();

    expect(result.ok).toBe(true);
    expect(devices.getDisplayMedia).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['NotAllowedError', 'blocked'],
    ['NotFoundError', 'blocked'],
    ['AbortError', 'failed'],
    ['NotReadableError', 'failed'],
  ])('tells a refused capture (%s) as %s, and starts nothing', async (name, error) => {
    const service = createScreenShareService(() => fakeDevices(refusing(name)));
    const heard = listen(service);

    const result = await service.start();

    expect(result).toEqual({ error, ok: false });
    expect(service.current()).toBeUndefined();
    expect(service.hasShared()).toBe(false);
    expect(heard.started).toEqual([]);
  });

  it('tries again after a failure, even one thrown at once', async () => {
    const devices = fakeDevices(() => {
      throw new TypeError('Bad options');
    });
    const service = createScreenShareService(() => devices);

    expect(await service.start()).toEqual({ error: 'failed', ok: false });
    devices.getDisplayMedia.mockImplementation(sharing);
    expect((await service.start()).ok).toBe(true);
  });

  it('does not pass a running capture off as failed when a view fails on "started"', async () => {
    const service = createScreenShareService(() => fakeDevices(sharing));
    service.bus.register(
      'started',
      () => {
        throw new Error('A view failed');
      },
      controller.signal,
    );

    // The bus dispatches DOM events: the browser reports a listener's error, and the capture goes on.
    const result = await service.start();

    expect(result.ok).toBe(true);
    expect(service.current()).toBeDefined();
  });

  it('cannot capture without mediaDevices, outside a secure context', async () => {
    const service = createScreenShareService<FakeStream>(() => undefined);

    expect(await service.start()).toEqual({ error: 'unsupported', ok: false });
  });
});
