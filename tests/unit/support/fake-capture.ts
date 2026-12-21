import { vi } from 'vitest';

import type { DisplayCapture, ScreenCaptureOptions } from '../../../src/types/screen-share.types';

/** What the browser says of a capture's source: Chrome gives an id as its label, Safari the window's title. */
export interface FakeSource {
  readonly label?: string;
  readonly displaySurface?: string;
  /** A camera's id, as the browser gives it for this site. */
  readonly deviceId?: string;
}

/** A captured track: `end()` does what the browser's "Stop sharing" does. */
export class FakeTrack extends EventTarget {
  isStopped = false;

  readonly label: string;

  private readonly _displaySurface: string | undefined;

  private readonly _deviceId: string | undefined;

  constructor({ deviceId, displaySurface = 'window', label = 'window:1234:0' }: FakeSource = {}) {
    super();
    this.label = label;
    this._displaySurface = displaySurface;
    this._deviceId = deviceId;
  }

  getSettings(): { readonly displaySurface?: string; readonly deviceId?: string } {
    return {
      ...(this._displaySurface === undefined ? {} : { displaySurface: this._displaySurface }),
      ...(this._deviceId === undefined ? {} : { deviceId: this._deviceId }),
    };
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

/** A camera plugged into the Mac, as `enumerateDevices` lists it. */
export interface FakeCamera {
  readonly deviceId: string;
  readonly label: string;
}

export type FakeCameraCapture = (constraints: MediaStreamConstraints) => Promise<FakeStream>;

/** The camera a `deviceId` constraint asks for, as an exact or an ideal. */
const deviceAsked = (constraints: MediaStreamConstraints): string | undefined => {
  const { video } = constraints;
  const deviceId = typeof video === 'object' ? video.deviceId : undefined;
  if (typeof deviceId === 'object' && !Array.isArray(deviceId)) {
    const asked = deviceId.exact ?? deviceId.ideal;
    return typeof asked === 'string' ? asked : undefined;
  }
  return typeof deviceId === 'string' ? deviceId : undefined;
};

/**
 * `navigator.mediaDevices`, as far as the camera app uses it: the cameras plugged in, and `getUserMedia` giving the
 * camera asked for when it is plugged in, else the first. `plug()` changes the cameras and says so, as the browser's
 * `devicechange` does.
 */
export class FakeCameras extends EventTarget {
  cameras: readonly FakeCamera[];

  readonly getUserMedia = vi.fn<FakeCameraCapture>((constraints) => {
    const asked = deviceAsked(constraints);
    const camera = this.cameras.find((each) => each.deviceId === asked) ?? this.cameras[0];
    return camera
      ? Promise.resolve(new FakeStream({ deviceId: camera.deviceId, label: camera.label }))
      : Promise.reject(new DOMException('No camera', 'NotFoundError'));
  });

  constructor(cameras: readonly FakeCamera[]) {
    super();
    this.cameras = cameras;
  }

  enumerateDevices(): Promise<readonly (FakeCamera & { readonly kind: MediaDeviceKind; readonly groupId: string })[]> {
    return Promise.resolve([
      { deviceId: 'microphone', groupId: '', kind: 'audioinput', label: 'MacBook Pro Microphone' },
      ...this.cameras.map((camera) => ({ ...camera, groupId: '', kind: 'videoinput' as const })),
    ]);
  }

  plug(cameras: readonly FakeCamera[]): void {
    this.cameras = cameras;
    this.dispatchEvent(new Event('devicechange'));
  }
}

/** Gives the app a fake `navigator.mediaDevices` of cameras; `undefined` for a browser with none. */
export const stubCameras = (cameras: FakeCameras | undefined): void => {
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: cameras });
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
