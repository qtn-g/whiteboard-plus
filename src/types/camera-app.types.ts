import type { CameraError } from './camera.types';

/** What the pane shows of a camera with no picture: never turned on, stopped by itself, or not started. */
export type CameraRest =
  { readonly kind: 'off' } | { readonly kind: 'ended' } | { readonly kind: 'failed'; readonly error: CameraError };

/**
 * What the camera app shows: one of the rests, with its button; `starting` while the camera is asked for, the rest it
 * left greyed; `live` the camera's picture.
 */
export type CameraView =
  CameraRest | { readonly kind: 'starting'; readonly from: CameraRest } | { readonly kind: 'live' };
