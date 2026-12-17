import type { ScreenSurface } from '../apps/screen/screen.constants';

/** What a captured track says of its source: a `MediaStreamTrack`, a stand-in in the tests. */
export interface SourceTrack {
  readonly label: string;
  getSettings(): { readonly displaySurface?: string };
}

/** The source shown in the share window's bar: by its name where the browser gives one, else by its kind. */
export type ScreenSource =
  { readonly kind: 'named'; readonly name: string } | { readonly kind: 'surface'; readonly surface: ScreenSurface };
