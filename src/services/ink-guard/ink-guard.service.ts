import { i18n } from '../../i18n/i18n';
import { discardedPanes } from '../layout/layout.rules';
import { layout } from '../layout/layout.service';
import { notifier } from '../notifier/notifier.service';

import type { InkGuard, InkGuardDependencies, PaneInk } from '../../types/ink-guard.types';

/**
 * Ink lives in memory: a pane closed, or showing another app, loses what was drawn in it, and a reload loses it all.
 * The guard says which changes would, so they ask first; the others go on at once.
 */
export const createInkGuard = ({ ask, layout: board }: InkGuardDependencies): InkGuard => {
  const panes = new Set<PaneInk>();

  const track = (pane: PaneInk, signal: AbortSignal): void => {
    panes.add(pane);
    signal.addEventListener('abort', () => panes.delete(pane), { once: true });
  };

  const losesInk: InkGuard['losesInk'] = (change) => {
    const before = board.current();
    const lost = new Set(discardedPanes(before, change(before)));
    return [...panes].some((pane) => lost.has(pane.paneId() ?? '') && pane.hasInk());
  };

  const holdsInk: InkGuard['holdsInk'] = () => [...panes].some((pane) => pane.hasInk());

  return { ask, holdsInk, losesInk, track };
};

export const inkGuard: InkGuard = createInkGuard({
  ask: () =>
    notifier.confirm({
      cancelLabel: i18n.t('inkGuard.cancel'),
      confirmLabel: i18n.t('inkGuard.confirm'),
      heading: i18n.t('inkGuard.heading'),
      text: i18n.t('inkGuard.text'),
      tone: 'danger',
    }),
  layout,
});
