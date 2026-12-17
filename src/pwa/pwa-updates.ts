import { registerSW } from 'virtual:pwa-register';
import { toast } from '@syware/jlib';

import { i18n } from '../i18n/i18n';

/**
 * Keeps the app on the Mac for lessons without internet, and says when a new version is ready. It never reloads by
 * itself: a lesson may be running, so the teacher chooses when.
 */
export const watchForUpdates = (): void => {
  const update = registerSW({
    onNeedRefresh: () => {
      toast({
        actionLabel: i18n.t('pwa.update'),
        closable: true,
        duration: 0,
        heading: i18n.t('pwa.updateHeading'),
        onAction: () => void update(true),
        text: i18n.t('pwa.updateText'),
        tone: 'info',
      });
    },
    onOfflineReady: () => {
      toast({ heading: i18n.t('pwa.offlineHeading'), text: i18n.t('pwa.offlineText'), tone: 'ok' });
    },
  });
};
