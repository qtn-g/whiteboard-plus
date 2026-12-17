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
 * `ended` on its bus, whether the app or the browser's own "Stop sharing" ends it.
 *
 * `devices` is read on each start: `navigator.mediaDevices` is missing outside a secure context.
 */
export const createScreenShareService = <S extends CapturedStream>(
  devices: () => DisplayCapture<S> | undefined,
): ScreenShareService<S> => {
  const bus = new Bus<ScreenShareEvents<S>>();
  let stream: S | undefined;
  let pending: Promise<Result<S, ScreenShareError>> | undefined;
  let tracksController = new AbortController();
  let hasShared = false;

  const stop = (): void => {
    if (!stream) {
      return;
    }
    const ended = stream;
    stream = undefined;
    tracksController.abort();
    ended.getTracks().forEach((track) => {
      track.stop();
    });
    bus.emit('ended');
  };

  const begin = (next: S): void => {
    stream = next;
    hasShared = true;
    tracksController = new AbortController();
    next.getTracks().forEach((track) => {
      track.addEventListener('ended', stop, { once: true, signal: tracksController.signal });
    });
    bus.emit('started', next);
  };

  // `getDisplayMedia` is called before the first await: it runs within the tap that asked for it.
  const capture = async (capturer: DisplayCapture<S>): Promise<Result<S, ScreenShareError>> => {
    try {
      const next = await capturer.getDisplayMedia(captureOptionsFor(capturer));
      begin(next);
      return { ok: true, value: next };
    } catch (error) {
      return { error: errorOf(error), ok: false };
    }
  };

  const start = (): Promise<Result<S, ScreenShareError>> => {
    if (stream) {
      return Promise.resolve({ ok: true, value: stream });
    }
    if (pending) {
      return pending;
    }
    const capturer = devices();
    if (typeof capturer?.getDisplayMedia !== 'function') {
      return Promise.resolve({ error: 'unsupported', ok: false });
    }
    const attempt = capture(capturer);
    pending = attempt;
    void attempt.then(() => {
      pending = pending === attempt ? undefined : pending;
    });
    return attempt;
  };

  return {
    bus,
    current: () => stream,
    hasShared: () => hasShared,
    start,
    stop,
  };
};

export const screenShare: ScreenShareService = createScreenShareService(() => navigator.mediaDevices);
