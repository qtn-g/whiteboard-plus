import type { LayoutService } from './layout.types';
import type { CapturedStream, ScreenShareService } from './screen-share.types';

/** What keeps the share and its window together: the layout it follows, and the share it stops. */
export interface ShareWindowOptions {
  readonly layout: Pick<LayoutService, 'bus'>;
  readonly screenShare: Pick<ScreenShareService<CapturedStream>, 'current' | 'stop'>;
  readonly signal: AbortSignal;
}
