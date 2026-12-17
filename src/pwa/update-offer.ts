import { i18n } from '../i18n/i18n';

import type { InkGuard } from '../types/ink-guard.types';
import type { Notifier } from '../types/notifier.types';

/**
 * Offers the new version until the teacher takes it: the update reloads the page, so ink that would be lost asks
 * first, and kept ink offers the update again.
 */
export const offerUpdate = ({
  guard,
  notifier,
  update,
}: {
  readonly guard: Pick<InkGuard, 'ask' | 'holdsInk'>;
  readonly notifier: Pick<Notifier, 'offer'>;
  readonly update: () => Promise<void>;
}): void => {
  const takeUpdate = async (): Promise<void> => {
    if (guard.holdsInk() && !(await guard.ask())) {
      offerUpdate({ guard, notifier, update });
      return;
    }
    await update();
  };
  notifier.offer({
    actionLabel: i18n.t('pwa.update'),
    heading: i18n.t('pwa.updateHeading'),
    onAction: () => void takeUpdate(),
    text: i18n.t('pwa.updateText'),
    tone: 'info',
  });
};
