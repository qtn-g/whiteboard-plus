import { toast } from '@syware/jlib';

import { i18n } from '../i18n/i18n';

import type { InkGuard } from '../types/ink-guard.types';

/**
 * Offers the new version until the teacher takes it: the update reloads the page, so ink that would be lost asks
 * first, and kept ink offers the update again.
 */
export const offerUpdate = ({
  guard,
  update,
}: {
  readonly guard: Pick<InkGuard, 'ask' | 'holdsInk'>;
  readonly update: () => Promise<void>;
}): void => {
  const takeUpdate = async (): Promise<void> => {
    if (guard.holdsInk() && !(await guard.ask())) {
      offerUpdate({ guard, update });
      return;
    }
    await update();
  };
  toast({
    actionLabel: i18n.t('pwa.update'),
    closable: true,
    duration: 0,
    heading: i18n.t('pwa.updateHeading'),
    onAction: () => void takeUpdate(),
    text: i18n.t('pwa.updateText'),
    tone: 'info',
  });
};
