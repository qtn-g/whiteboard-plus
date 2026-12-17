import { i18n } from '../../i18n/i18n';
import { discardedPanes } from '../layout/layout.rules';
import { layout } from '../layout/layout.service';
import { notifier } from '../notifier/notifier.service';

import type { InkGuard, InkGuardDependencies, LayoutChange, PaneInk } from '../../types/ink-guard.types';

/**
 * Ink lives in memory: a pane closed, or showing another app, loses what was drawn in it, and a reload loses it all.
 * The guard says which changes would, so they ask first; the others go on at once. An app may ask in its own words,
 * as the shared screen does: losing its drawing stops the share.
 */
export const createInkGuard = ({ confirm, layout: board, question }: InkGuardDependencies): InkGuard => {
  const panes = new Set<PaneInk>();

  const track = (pane: PaneInk, signal: AbortSignal): void => {
    panes.add(pane);
    signal.addEventListener('abort', () => panes.delete(pane), { once: true });
  };

  /** The panes with ink that the change takes away. */
  const panesLosingInk = (change: LayoutChange): readonly PaneInk[] => {
    const before = board.current();
    const lost = new Set(discardedPanes(before, change(before)));
    return [...panes].filter((pane) => lost.has(pane.paneId() ?? '') && pane.hasInk());
  };

  const losesInk: InkGuard['losesInk'] = (change) => panesLosingInk(change).length > 0;

  const holdsInk: InkGuard['holdsInk'] = () => [...panes].some((pane) => pane.hasInk());

  const ask: InkGuard['ask'] = () => confirm(question());

  const askBefore: InkGuard['askBefore'] = (change) => {
    const own = panesLosingInk(change)
      .map((pane) => pane.lossQuestion())
      .find((each) => each !== undefined);
    return confirm(own ?? question());
  };

  return { ask, askBefore, holdsInk, losesInk, track };
};

export const inkGuard: InkGuard = createInkGuard({
  confirm: (question) => notifier.confirm(question),
  layout,
  question: () => ({
    cancelLabel: i18n.t('inkGuard.cancel'),
    confirmLabel: i18n.t('inkGuard.confirm'),
    heading: i18n.t('inkGuard.heading'),
    text: i18n.t('inkGuard.text'),
    tone: 'danger',
  }),
});
