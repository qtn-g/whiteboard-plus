import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createScreenShareService } from '../../src/services/screen-share/screen-share.service';
import { FakeStream, fakeDevices, refusing, sharing } from './support/fake-capture';

import type { ScreenShareService } from '../../src/types/screen-share.types';

describe('screen-share service', () => {
  let controller = new AbortController();

  beforeEach(() => {
    controller = new AbortController();
  });

  afterEach(() => controller.abort());

  const listen = (
    service: ScreenShareService<FakeStream>,
  ): { started: FakeStream[]; changed: FakeStream[]; ended: number } => {
    const heard: { started: FakeStream[]; changed: FakeStream[]; ended: number } = {
      changed: [],
      ended: 0,
      started: [],
    };
    service.bus.register('started', (stream) => heard.started.push(stream), controller.signal);
    service.bus.register('changed', (stream) => heard.changed.push(stream), controller.signal);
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
  describe('switch', () => {
    /** A picker the test answers: the browser's, open until a source is chosen or it is cancelled. */
    const openPicker = () => {
      const answers: { choose: (stream: FakeStream) => void; cancel: () => void }[] = [];
      const devices = fakeDevices(sharing);
      const service = createScreenShareService(() => devices);
      const pick = () => {
        devices.getDisplayMedia.mockImplementationOnce(
          () =>
            new Promise((resolve, reject) => {
              answers.push({ cancel: () => reject(new DOMException('Cancelled', 'NotAllowedError')), choose: resolve });
            }),
        );
        return service.switch();
      };
      return { answers, devices, pick, service };
    };

    it('asks the browser again within the tap, and keeps the current source until another is chosen', async () => {
      const { answers, devices, pick, service } = openPicker();
      await service.start();
      const first = service.current();
      const heard = listen(service);

      const switching = pick();

      expect(devices.getDisplayMedia).toHaveBeenCalledTimes(2);
      expect(service.current()).toBe(first);
      expect(first?.track.isStopped).toBe(false);
      const second = new FakeStream();
      answers[0]?.choose(second);
      expect(await switching).toEqual({ ok: true, value: second });
      expect(service.current()).toBe(second);
      expect(first?.track.isStopped).toBe(true);
      expect(heard).toEqual({ changed: [second], ended: 0, started: [] });
    });

    it('changes nothing when the picker is cancelled', async () => {
      const { answers, pick, service } = openPicker();
      await service.start();
      const first = service.current();
      const heard = listen(service);

      const switching = pick();
      answers[0]?.cancel();

      expect(await switching).toEqual({ error: 'blocked', ok: false });
      expect(service.current()).toBe(first);
      expect(first?.track.isStopped).toBe(false);
      expect(heard).toEqual({ changed: [], ended: 0, started: [] });
    });

    it('follows the new source only: the old one ending says nothing, the new one ending ends the share', async () => {
      const { answers, pick, service } = openPicker();
      await service.start();
      const first = service.current();
      const switching = pick();
      const second = new FakeStream();
      answers[0]?.choose(second);
      await switching;
      const heard = listen(service);

      first?.track.end();
      expect(heard.ended).toBe(0);
      second.track.end();

      expect(heard.ended).toBe(1);
      expect(service.current()).toBeUndefined();
    });

    it('opens one picker for two taps', async () => {
      const { devices, pick, service } = openPicker();
      await service.start();

      const [first, second] = [pick(), service.switch()];

      expect(devices.getDisplayMedia).toHaveBeenCalledTimes(2);
      expect(second).toBe(first);
    });

    it('starts a share when nothing is shared', async () => {
      const service = createScreenShareService(() => fakeDevices(sharing));
      const heard = listen(service);

      const result = await service.switch();

      expect(result.ok && result.value).toBe(service.current());
      expect(heard.started).toEqual([service.current()]);
    });

    it('begins again with the source chosen when the share ended while the picker showed', async () => {
      const { answers, pick, service } = openPicker();
      await service.start();
      const switching = pick();
      service.current()?.track.end();
      const heard = listen(service);

      const second = new FakeStream();
      answers[0]?.choose(second);
      await switching;

      expect(heard).toEqual({ changed: [], ended: 0, started: [second] });
      expect(service.current()).toBe(second);
    });
  });
});
