import { Bus } from '@jadis/core';

import { BLOCKED_ERROR_NAMES, PREFERRED_DISPLAY_SURFACE, SCREEN_CAPTURE_OPTIONS } from './screen-share.constants';

import type { Result } from '../../types/result.types';
import type {
  CapturedStream,
  DisplayCapture,
  ScreenCaptureOptions,
  ScreenShareError,
  ScreenShareEvents,
  ScreenShareService,
} from '../../types/screen-share.types';

/** Asks for a window first, where the browser can be asked for one. */
const captureOptionsFor = <S extends CapturedStream>(devices: DisplayCapture<S>): ScreenCaptureOptions => ({
  ...SCREEN_CAPTURE_OPTIONS,
  video: devices.getSupportedConstraints().displaySurface ? { displaySurface: PREFERRED_DISPLAY_SURFACE } : true,
});

// By its name, not `instanceof`: a DOMException is not always an Error of this realm.
const errorOf = (error: unknown): ScreenShareError =>
  typeof error === 'object' &&
  error !== null &&
  'name' in error &&
  BLOCKED_ERROR_NAMES.some((name) => name === error.name)
    ? 'blocked'
    : 'failed';

/**
 * The app's one screen capture. It captures once, however many views show the screen, and announces `started` and
 * `ended` on its bus, whether the app or the browser's own "Stop sharing" ends it, and `changed` when another source
 * takes the current one's place.
 *
 * `devices` is read on each capture: `navigator.mediaDevices` is missing outside a secure context.
 */
export const createScreenShareService = <S extends CapturedStream>(
  devices: () => DisplayCapture<S> | undefined,
): ScreenShareService<S> => {
  const bus = new Bus<ScreenShareEvents<S>>();
  let stream: S | undefined;
  let starting: Promise<Result<S, ScreenShareError>> | undefined;
  let switching: Promise<Result<S, ScreenShareError>> | undefined;
  let tracksController = new AbortController();
  let hasShared = false;

  const stopTracks = (ended: S): void => {
    tracksController.abort();
    ended.getTracks().forEach((track) => {
      track.stop();
    });
  };

  const stop = (): void => {
    if (!stream) {
      return;
    }
    const ended = stream;
    stream = undefined;
    stopTracks(ended);
    bus.emit('ended');
  };

  /** Shows this stream from now on, and ends the share when the browser stops it. */
  const follow = (next: S): void => {
    stream = next;
    hasShared = true;
    tracksController = new AbortController();
    next.getTracks().forEach((track) => {
      track.addEventListener('ended', stop, { once: true, signal: tracksController.signal });
    });
  };

  const begin = (next: S): void => {
    follow(next);
    bus.emit('started', next);
  };

  /** The new source in place of the old one, whose tracks stop only now: the screen never goes blank between. */
  const replace = (next: S): void => {
    const previous = stream;
    if (!previous) {
      begin(next);
      return;
    }
    stopTracks(previous);
    follow(next);
    bus.emit('changed', next);
  };

  // `getDisplayMedia` is called before the first await: it runs within the tap that asked for it.
  const capture = async (capturer: DisplayCapture<S>, use: (next: S) => void): Promise<Result<S, ScreenShareError>> => {
    try {
      const next = await capturer.getDisplayMedia(captureOptionsFor(capturer));
      use(next);
      return { ok: true, value: next };
    } catch (error) {
      return { error: errorOf(error), ok: false };
    }
  };

  /** A capture of the devices, or why there can be none. */
  const captureWith = (use: (next: S) => void): Promise<Result<S, ScreenShareError>> => {
    const capturer = devices();
    if (typeof capturer?.getDisplayMedia !== 'function') {
      return Promise.resolve({ error: 'unsupported', ok: false });
    }
    return capture(capturer, use);
  };

  const start = (): Promise<Result<S, ScreenShareError>> => {
    if (stream) {
      return Promise.resolve({ ok: true, value: stream });
    }
    if (starting) {
      return starting;
    }
    const attempt = captureWith(begin);
    starting = attempt;
    void attempt.then(() => {
      starting = starting === attempt ? undefined : starting;
    });
    return attempt;
  };

  const switchSource = (): Promise<Result<S, ScreenShareError>> => {
    if (!stream) {
      return start();
    }
    if (switching) {
      return switching;
    }
    const attempt = captureWith(replace);
    switching = attempt;
    void attempt.then(() => {
      switching = switching === attempt ? undefined : switching;
    });
    return attempt;
  };

  return {
    bus,
    current: () => stream,
    hasShared: () => hasShared,
    start,
    stop,
    switch: switchSource,
  };
};

export const screenShare: ScreenShareService = createScreenShareService(() => navigator.mediaDevices);
