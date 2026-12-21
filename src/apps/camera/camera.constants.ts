import type { CameraError, CameraTexts } from '../../types/camera.types';
import type { CameraRest } from '../../types/camera-app.types';
import type { TextKey } from '../../types/i18n.types';

export const CAMERA_APP_ID = 'camera';

export const CAMERA_ICON = 'camera';

/** The header's action: the next camera. */
export const CAMERA_SWITCH_ICON = 'switch-camera';

/** The minimum of cameras plugged in for "Autre caméra" to have one to go to. */
export const CAMERA_SWITCH_MIN = 2;

/** The camera never turned on, or turned off: what the pane shows of it, and what it waits with under the picture. */
export const CAMERA_REST_OFF: CameraRest = { kind: 'off' };

/**
 * The picture asked for: the board's own size, sharp on it and light enough to draw over with no lag. A camera that
 * cannot gives the nearest it has. No sound: the microphone is never asked for.
 */
export const CAMERA_CONSTRAINTS = {
  audio: false,
  video: { height: { ideal: 1080 }, width: { ideal: 1920 } },
} as const satisfies MediaStreamConstraints;

/** A camera, in the browser's list of devices. */
export const CAMERA_DEVICE_KIND: MediaDeviceKind = 'videoinput';

/** The USB vendor and product ids Chrome adds to a camera's label: "IPEVO V4K (1778:d002)". */
export const CAMERA_USB_ID = /\s*\([0-9a-f]{4}:[0-9a-f]{4}\)$/iu;

/** The errors `getUserMedia` gives, by their name, and what the pane says of each. */
export const CAMERA_ERROR_OF_NAME: Readonly<Record<string, CameraError>> = {
  AbortError: 'busy',
  NotAllowedError: 'blocked',
  NotFoundError: 'notFound',
  NotReadableError: 'busy',
  OverconstrainedError: 'notFound',
  SecurityError: 'blocked',
};

const RETRY: TextKey = 'apps.camera.retry';

/** What the pane says when the camera did not start, with "Réessayer" where asking again may help. */
export const CAMERA_ERROR_TEXTS: Readonly<Record<CameraError, CameraTexts>> = {
  blocked: {
    button: RETRY,
    hasSteps: true,
    heading: 'apps.camera.blocked.heading',
    text: 'apps.camera.blocked.text',
  },
  busy: { button: RETRY, hasSteps: false, heading: 'apps.camera.busy.heading', text: 'apps.camera.busy.text' },
  failed: { button: RETRY, hasSteps: false, heading: 'apps.camera.failed.heading', text: 'apps.camera.failed.text' },
  notFound: {
    button: RETRY,
    hasSteps: false,
    heading: 'apps.camera.notFound.heading',
    text: 'apps.camera.notFound.text',
  },
  unsupported: {
    button: undefined,
    hasSteps: false,
    heading: 'apps.camera.unsupported.heading',
    text: 'apps.camera.unsupported.text',
  },
};

/** What the pane says before the camera is turned on, and once it stopped by itself. */
export const CAMERA_REST_TEXTS: Readonly<Record<'off' | 'ended', CameraTexts>> = {
  ended: {
    button: 'apps.camera.restart',
    hasSteps: false,
    heading: 'apps.camera.ended',
    text: 'apps.camera.endedText',
  },
  off: {
    button: 'apps.camera.start',
    hasSteps: false,
    heading: 'apps.camera.off',
    text: 'apps.camera.offText',
  },
};
