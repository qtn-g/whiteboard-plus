import { vi } from 'vitest';

import type { DisplayCapture, ScreenCaptureOptions } from '../../../src/types/screen-share.types';

/** What the browser says of a capture's source: Chrome gives an id as its label, Safari the window's title. */
export interface FakeSource {
  readonly label?: string;
  readonly displaySurface?: string;
}

/** A captured track: `end()` does what the browser's "Stop sharing" does. */
export class FakeTrack extends EventTarget {
  isStopped = false;

  readonly label: string;

  private readonly _displaySurface: string | undefined;

  constructor({ displaySurface = 'window', label = 'window:1234:0' }: FakeSource = {}) {
    super();
    this.label = label;
    this._displaySurface = displaySurface;
  }

  getSettings(): { readonly displaySurface?: string } {
    return this._displaySurface === undefined ? {} : { displaySurface: this._displaySurface };
  }

  stop(): void {
    this.isStopped = true;
  }

  end(): void {
    this.dispatchEvent(new Event('ended'));
  }
}

export class FakeStream {
  readonly track: FakeTrack;

  constructor(source: FakeSource = {}) {
    this.track = new FakeTrack(source);
  }

  getTracks(): readonly FakeTrack[] {
    return [this.track];
  }
}

export type FakeCapture = (options: ScreenCaptureOptions) => Promise<FakeStream>;

export type FakeDevices = DisplayCapture<FakeStream> & {
  readonly getDisplayMedia: ReturnType<typeof vi.fn<FakeCapture>>;
};

export const sharing: FakeCapture = () => Promise.resolve(new FakeStream());

export const refusing =
  (name: string): FakeCapture =>
  () =>
    Promise.reject(new DOMException('Refused', name));

/** `navigator.mediaDevices`, as far as the screen-share service uses it. */
export const fakeDevices = (
  capture: FakeCapture,
  supported: MediaTrackSupportedConstraints = { displaySurface: true },
): FakeDevices => ({
  getDisplayMedia: vi.fn<FakeCapture>(capture),
  getSupportedConstraints: () => supported,
});

/** Gives the app's own screen-share service a fake `navigator.mediaDevices`. */
export const stubMediaDevices = (devices: FakeDevices): void => {
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: devices });
};

/** Lets a capture's promises settle. */
export const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve));

/** jsdom has no modal dialogs: opening one only marks it open, and closing fires `close` in a later task. */
export const stubModalDialogs = (): void => {
  HTMLDialogElement.prototype.showModal ??= function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ??= function close(this: HTMLDialogElement) {
    this.open = false;
    setTimeout(() => this.dispatchEvent(new Event('close')));
  };
};
