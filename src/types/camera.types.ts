import type { TextKey } from './i18n.types';

/** A camera as the browser lists it: a `MediaDeviceInfo`, a stand-in in the tests. */
export interface CameraInfo {
  readonly deviceId: string;
  readonly label: string;
}

/** What names a camera: the browser's label, and its place in the browser's list, from 1. */
export interface CameraLabel {
  readonly label: string;
  readonly number: number;
}

/** The cameras listed, and the one shown, if any. */
export interface CameraChoice {
  readonly cameras: readonly CameraInfo[];
  readonly currentId: string | undefined;
}

/**
 * Why a camera did not start: `blocked` refused, by the teacher, the browser or macOS; `notFound` no camera; `busy`
 * held by another application; `unsupported` a browser with no camera at all; `failed` anything else.
 */
export type CameraError = 'blocked' | 'notFound' | 'busy' | 'unsupported' | 'failed';

/** What the pane says of a camera with no picture, and its button: none in a browser with no camera. */
export interface CameraTexts {
  readonly heading: TextKey;
  readonly text: TextKey;
  readonly button: TextKey | undefined;
  /** Whether macOS's permission steps show, on a Mac. */
  readonly hasSteps: boolean;
}

/** What to do when cameras are plugged in or out, until the signal aborts. */
export interface CameraFollow {
  readonly onChange: () => void;
  readonly signal: AbortSignal;
}
