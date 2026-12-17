import { registerSW } from 'virtual:pwa-register';

import { i18n } from '../i18n/i18n';
import { inkGuard } from '../services/ink-guard/ink-guard.service';
import { notifier } from '../services/notifier/notifier.service';
import { offerUpdate } from './update-offer';

/**
 * Keeps the app on the Mac for lessons without internet, and says when a new version is ready. It never reloads by
 * itself: a lesson may be running, so the teacher chooses when.
 */
export const watchForUpdates = (): void => {
  const update = registerSW({
    onNeedRefresh: () => offerUpdate({ guard: inkGuard, notifier, update: () => update(true) }),
    onOfflineReady: () => {
      notifier.notify({ heading: i18n.t('pwa.offlineHeading'), text: i18n.t('pwa.offlineText'), tone: 'ok' });
    },
  });
};
