import type { WbCameraApp } from '../../src/apps/camera/camera-app';
import type { PaneHeading } from '../../src/types/app.types';
import type { InkTarget } from '../../src/types/ink-target.types';
import type { FakeStream } from '../unit/support/fake-capture';

/** A camera app in its pane: the headings it gave the pane, and the ink it offered the dock, in order. */
export interface RenderedCamera {
  readonly app: WbCameraApp;
  readonly headings: PaneHeading[];
  readonly offered: (InkTarget | undefined)[];
}

/** What the pane shows without a picture: its heading, its line, and its button, if any. */
export interface CameraPaneState {
  readonly button: string | undefined;
  readonly heading: string | undefined;
  readonly text: string | undefined;
}

/** `getUserMedia` held: the test gives it a stream, or has it refuse with an error's name. */
export interface HeldCamera {
  give: (stream: FakeStream) => void;
  refuse: (name: string) => void;
}
