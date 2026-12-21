import type { TextKey } from './i18n.types';
import type { CapturedStream, ScreenShareError, ScreenShareService } from './screen-share.types';

/** What the share dialog shows: the mirror-loop tip before the first capture, or why a capture did not start. */
export type ShareDialogView = 'tip' | ScreenShareError;

export interface ShareDialogTexts {
  readonly heading: TextKey;
  readonly text: TextKey;
  readonly dismiss: TextKey;
  /** The button that captures, if there is a capture to try. */
  readonly confirm: TextKey | undefined;
  /** Whether the macOS permission steps show, on a Mac. */
  readonly hasSteps: boolean;
}

/** What the dialog needs of the screen-share service, whatever the stream. */
export type ScreenCapturer = Pick<ScreenShareService<CapturedStream>, 'current' | 'hasShared' | 'start'>;

/** A capture asked for by a tap, and what to do once the screen is shared. */
export interface ShareRequest {
  readonly service: ScreenCapturer;
  readonly onShared: () => void;
}
