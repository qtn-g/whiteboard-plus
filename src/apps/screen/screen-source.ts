import { SCREEN_DEFAULT_SURFACE, SCREEN_SURFACES, SCREEN_TECHNICAL_LABEL } from './screen.constants';

import type { ScreenSource, SourceTrack } from '../../types/screen-source.types';
import type { ScreenSurface } from './screen.constants';

const isScreenSurface = (value: string | undefined): value is ScreenSurface =>
  SCREEN_SURFACES.some((surface) => surface === value);

const isSourceName = (label: string): boolean => label !== '' && !SCREEN_TECHNICAL_LABEL.test(label);

/** What was shared: the window's title where the browser gives it, else its kind, a window by default. */
export const sourceOf = (track: SourceTrack | undefined): ScreenSource => {
  const label = track?.label.trim() ?? '';
  if (isSourceName(label)) {
    return { kind: 'named', name: label };
  }
  const surface = track?.getSettings().displaySurface;
  return { kind: 'surface', surface: isScreenSurface(surface) ? surface : SCREEN_DEFAULT_SURFACE };
};
