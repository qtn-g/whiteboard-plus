import type { Bus } from '@jadis/core';
import type { Result } from './result.types';

/** A captured track: it can be stopped, and it ends when the user stops sharing from the browser. */
export interface CapturedTrack {
  stop(): void;
  addEventListener(type: 'ended', listener: () => void, options?: AddEventListenerOptions): void;
}

/** What a capture gives: a `MediaStream` in the browser, a stand-in in the tests. */
export interface CapturedStream {
  getTracks(): readonly CapturedTrack[];
}

/** The display-media options, with the two that TypeScript's DOM types do not know yet. */
export interface ScreenCaptureOptions extends DisplayMediaStreamOptions {
  readonly selfBrowserSurface?: 'exclude' | 'include';
  readonly surfaceSwitching?: 'exclude' | 'include';
}

/** The part of `navigator.mediaDevices` that captures the screen. */
export interface DisplayCapture<S extends CapturedStream> {
  getDisplayMedia(options: ScreenCaptureOptions): Promise<S>;
  getSupportedConstraints(): MediaTrackSupportedConstraints;
}

/**
 * Why a capture did not start: `blocked` when it was refused, by the user or by macOS (the browser does not say
 * which), `unsupported` when the browser cannot capture, `failed` otherwise.
 */
export type ScreenShareError = 'blocked' | 'failed' | 'unsupported';

/**
 * `started` when a share begins, `ended` when it ends. `changed` when `switch()` puts another source in place of the
 * current one: the share goes on, so a view shows the new stream, and what follows a share only (the dock's "share")
 * hears nothing. A share that ended while the picker showed begins again with the source chosen: `started`.
 */
// A type, not an interface: a Bus's schema needs the index signature only type literals have.
export type ScreenShareEvents<S> = {
  started: S;
  changed: S;
  ended: undefined;
};

/** The app's one screen capture: every view of the screen shows the same stream. */
export interface ScreenShareService<S extends CapturedStream = MediaStream> {
  readonly bus: Bus<ScreenShareEvents<S>>;
  current(): S | undefined;
  /** Whether a capture has started since the app loaded: the mirror-loop tip shows before the first one. */
  hasShared(): boolean;
  /** Captures the screen, or gives the capture under way. Call it from a tap: browsers ask for a user gesture. */
  start(): Promise<Result<S, ScreenShareError>>;
  /**
   * Asks the browser for another source, from a tap too, and keeps the current one until it arrives. A picker
   * cancelled changes nothing and ends as `blocked`. With nothing shared, it starts a share.
   */
  switch(): Promise<Result<S, ScreenShareError>>;
  stop(): void;
}
