import { i18n } from '../../i18n/i18n';
import { CAMERA_CONSTRAINTS, CAMERA_ERROR_OF_NAME, CAMERA_USB_ID } from './camera.constants';

import type { CameraChoice, CameraError, CameraLabel } from '../../types/camera.types';

/** A camera's name: the browser's label without Chrome's USB ids, or "Caméra 2" by its place when it has none. */
export const cameraName = ({ label, number }: CameraLabel): string => {
  const name = label.replace(CAMERA_USB_ID, '').trim();
  return name === '' ? i18n.t('apps.camera.unnamed', { number }) : name;
};

/** The camera after the one shown, in the browser's order, back to the first after the last or for one unplugged. */
export const nextCamera = ({ cameras, currentId }: CameraChoice): string | undefined => {
  const index = cameras.findIndex((camera) => camera.deviceId === currentId);
  return cameras[(index + 1) % cameras.length]?.deviceId;
};

const errorName = (error: unknown): string =>
  typeof error === 'object' && error !== null && 'name' in error && typeof error.name === 'string' ? error.name : '';

/**
 * What the pane says of a camera that did not start, from the browser's error: by its name, not `instanceof`, as a
 * DOMException is not always an Error of this realm.
 */
export const cameraErrorOf = (error: unknown): CameraError => {
  const name = errorName(error);
  return (Object.hasOwn(CAMERA_ERROR_OF_NAME, name) && CAMERA_ERROR_OF_NAME[name]) || 'failed';
};

/** Whether the browser can use a camera at all: `navigator.mediaDevices` is missing outside a secure context. */
export const isCameraSupported = (devices: { readonly getUserMedia?: unknown } | undefined): boolean =>
  typeof devices?.getUserMedia === 'function';

/** The picture asked for, from the camera given, or from the browser's own choice with none. */
const cameraConstraints = (deviceId: ConstrainDOMString | undefined): MediaStreamConstraints => ({
  ...CAMERA_CONSTRAINTS,
  video: { ...CAMERA_CONSTRAINTS.video, ...(deviceId === undefined ? {} : { deviceId }) },
});

/** The camera to start: the one kept for the next lesson as an ideal, so one unplugged since gives the browser's own. */
export const keptCameraConstraints = (deviceId: string | undefined): MediaStreamConstraints =>
  cameraConstraints(deviceId === undefined ? undefined : { ideal: deviceId });

/** The camera "Autre caméra" goes to, and none other: one that does not start leaves the camera shown. */
export const chosenCameraConstraints = (deviceId: string): MediaStreamConstraints =>
  cameraConstraints({ exact: deviceId });
