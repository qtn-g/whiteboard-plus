import { SCREEN_APP_ID } from '../apps/screen/screen.constants';
import { showsApp } from '../services/layout/layout.rules';

import type { ShareWindowOptions } from '../types/share-window.types';

/**
 * Sharing ⇔ a pane shows the screen. Whatever closes the last screen pane (its own "stop", its ×, "Plein écran" on
 * the other pane, "Changer", "Applications"), the capture stops with it: the Mac no longer records a window that the
 * board does not show. Followed from the layout, so that no way of closing it is forgotten.
 */
export const stopShareWithItsWindow = ({ layout, onStopped, screenShare, signal }: ShareWindowOptions): void => {
  layout.bus.register(
    'change',
    (state) => {
      if (!screenShare.current() || showsApp(state, SCREEN_APP_ID)) {
        return;
      }
      screenShare.stop();
      onStopped();
    },
    signal,
  );
};
