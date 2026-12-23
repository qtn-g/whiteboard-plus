export interface InkSaverOptions {
  /** Whether a finger is on the ink: writing now would hold back the stroke it draws. */
  readonly isDrawing: () => boolean;
  readonly save: () => void;
  readonly signal: AbortSignal;
}
