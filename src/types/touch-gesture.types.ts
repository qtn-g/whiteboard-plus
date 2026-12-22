/** A point on the element the gestures are followed on, in CSS pixels from its top left corner. */
export type GesturePoint = readonly [x: number, y: number];

/** How the view under the fingers moves: slid by `pan`, then scaled by `zoom` around `center`. */
export interface ViewChange {
  readonly pan: GesturePoint;
  readonly zoom: number;
  readonly center: GesturePoint;
}

/**
 * What the gestures on an element mean: one finger, or the board's one pointer, draws a stroke; two fingers, a wheel
 * or a trackpad move and zoom the view. The stroke's handlers get the pointer's events, for their coalesced points.
 */
export interface GestureHandlers {
  readonly strokeStart: (event: PointerEvent) => void;
  readonly strokeMove: (event: PointerEvent) => void;
  readonly strokeEnd: (event: PointerEvent) => void;
  /** The pointer went elsewhere without coming up here, such as to another app: what was drawn may stay or go. */
  readonly strokeLost: () => void;
  /** The stroke leaves nothing: the system took the pointer back, or a second finger came to move the view. */
  readonly strokeCancel: () => void;
  readonly view: (change: ViewChange) => void;
}

export interface GestureOptions {
  readonly handlers: GestureHandlers;
  /** Aborts when the element stops following its gestures. */
  readonly signal: AbortSignal;
}

/**
 * Where the gestures are: no finger down; one drawing; two or more moving the view; or the fingers of a pinch coming
 * up, which draw nothing until the last one is up.
 */
export type GestureMode =
  | { readonly kind: 'idle' }
  | { readonly kind: 'stroke'; readonly pointerId: number }
  | { readonly kind: 'view' }
  | { readonly kind: 'settling' };

/** Two fingers on the element. */
export type PointerPair = readonly [GesturePoint, GesturePoint];

/** What a wheel gives: a mouse's wheel or a trackpad's two fingers, which browsers send as a wheel with Ctrl. */
export interface WheelInput {
  readonly deltaX: number;
  readonly deltaY: number;
  readonly deltaMode: number;
  /** Set by the browser on a trackpad's pinch, and by Ctrl held on a mouse's wheel: a zoom, not a slide. */
  readonly ctrlKey: boolean;
  readonly point: GesturePoint;
}

/** Safari's own pinch on a trackpad: how much it has scaled since it began, and where. */
export interface ScaleGesture {
  readonly scale: number;
  readonly clientX: number;
  readonly clientY: number;
}
