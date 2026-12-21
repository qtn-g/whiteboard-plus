import { CAMERA_DEVICE_KIND } from './camera.constants';
import { cameraErrorOf, isCameraSupported } from './camera.rules';

import type { CameraError, CameraFollow, CameraInfo } from '../../types/camera.types';
import type { Result } from '../../types/result.types';

/** `navigator.mediaDevices`, which is missing outside a secure context. */
const mediaDevices = (): MediaDevices | undefined =>
  typeof navigator === 'undefined' || !('mediaDevices' in navigator) ? undefined : navigator.mediaDevices;

/**
 * Turns a camera on, or says why it did not. `getUserMedia` is called before the first await: from a tap, it runs
 * within it.
 */
export const openCamera = async (constraints: MediaStreamConstraints): Promise<Result<MediaStream, CameraError>> => {
  const devices = mediaDevices();
  if (!(devices && isCameraSupported(devices))) {
    return { error: 'unsupported', ok: false };
  }
  try {
    return { ok: true, value: await devices.getUserMedia(constraints) };
  } catch (error) {
    return { error: cameraErrorOf(error), ok: false };
  }
};

/** Turns a camera off, if there is one: its light goes out at once. */
export const stopCamera = (stream: MediaStream | undefined): void => {
  if (!stream) {
    return;
  }
  stream.getTracks().forEach((track) => {
    track.stop();
  });
};

/** The cameras plugged in, in the browser's order; none where the browser cannot list them. */
export const listCameras = async (): Promise<readonly CameraInfo[]> => {
  const devices = mediaDevices();
  if (typeof devices?.enumerateDevices !== 'function') {
    return [];
  }
  try {
    const listed = await devices.enumerateDevices();
    return listed
      .filter((device) => device.kind === CAMERA_DEVICE_KIND)
      .map(({ deviceId, label }) => ({ deviceId, label }));
  } catch {
    return [];
  }
};

/** Hears the cameras plugged in or out, until the signal aborts. */
export const followCameras = ({ onChange, signal }: CameraFollow): void => {
  mediaDevices()?.addEventListener('devicechange', onChange, { signal });
};

/** The camera a stream shows, by the id and the label the browser gives it. */
export const cameraOf = (stream: MediaStream): CameraInfo => {
  const [track] = stream.getTracks();
  return { deviceId: track?.getSettings().deviceId ?? '', label: track?.label ?? '' };
};
