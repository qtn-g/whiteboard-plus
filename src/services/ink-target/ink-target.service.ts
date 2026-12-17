import { Bus } from '@jadis/core';

import { DEFAULT_INK_SETTINGS } from '../../ink/ink.constants';
import { settings } from '../settings/settings.service';
import { rememberColor, shownRecentColors } from './ink-target.rules';

import type { InkColor, InkSettings } from '../../types/ink.types';
import type {
  AttachedInk,
  InkDockView,
  InkTarget,
  InkTargetDependencies,
  InkTargetEvents,
  InkTargetService,
} from '../../types/ink-target.types';

/**
 * One dock drives the ink of one pane at a time: the one focused last that has ink. Each pane attaches its ink when
 * it gains focus, or offers it behind the others while not focused; an ink that goes gives the dock back to the one
 * before it. The dock's tool, colour and width go to the ink driven, and to each ink as it is driven.
 */
export const createInkTargetService = ({
  keep,
  keepRecentColors,
  kept,
  keptRecentColors,
}: InkTargetDependencies): InkTargetService => {
  const bus = new Bus<InkTargetEvents>();
  /** The inks attached, the one the dock drives last. */
  let attachments: readonly AttachedInk[] = [];
  let chosen: InkSettings | undefined;
  let recent: readonly InkColor[] | undefined;

  // Read when first needed: the settings are loaded at start, after this module.
  const settingsNow = (): InkSettings => chosen ?? kept() ?? DEFAULT_INK_SETTINGS;

  const recentNow = (): readonly InkColor[] =>
    shownRecentColors({ chosen: settingsNow().color, recent: recent ?? keptRecentColors() });

  const driven = (): InkTarget | undefined => attachments.at(-1)?.target;

  const current = (): InkDockView => ({
    recentColors: recentNow(),
    settings: settingsNow(),
    target: driven()?.inkState(),
  });

  const announce = (): void => {
    bus.emit('change', current());
  };

  /** Replaces the inks attached, and tells the one driven now, if it changed, the settings it draws with. */
  const updateAttachments = (next: readonly AttachedInk[]): void => {
    const before = driven();
    attachments = next;
    const after = driven();
    if (after === before) {
      return;
    }
    after?.useInkSettings(settingsNow());
    announce();
  };

  const release = (attachment: AttachedInk): void => {
    updateAttachments(attachments.filter((each) => each !== attachment));
  };

  /** Puts the ink among those attached, once, where `place` says, and lets it go when its signal aborts. */
  const add = (
    { signal, target }: AttachedInk,
    place: (others: readonly AttachedInk[], attachment: AttachedInk) => readonly AttachedInk[],
  ): void => {
    if (signal.aborted) {
      return;
    }
    const attachment: AttachedInk = { signal, target };
    signal.addEventListener('abort', () => release(attachment), { once: true });
    updateAttachments(
      place(
        attachments.filter((each) => each.target !== target),
        attachment,
      ),
    );
  };

  const attach: InkTargetService['attach'] = (target, signal) => {
    if (driven() === target) {
      return;
    }
    add({ signal, target }, (others, attachment) => [...others, attachment]);
  };

  const offer: InkTargetService['offer'] = (target, signal) => {
    if (attachments.some((each) => each.target === target)) {
      return;
    }
    add({ signal, target }, (others, attachment) => [attachment, ...others]);
  };

  const choose: InkTargetService['choose'] = (change) => {
    const before = settingsNow();
    const next = { ...before, ...change };
    if (next.color !== before.color) {
      recent = rememberColor({ from: before.color, recent: recentNow(), to: next.color });
      keepRecentColors(recent);
    }
    chosen = next;
    keep(next);
    driven()?.useInkSettings(next);
    announce();
  };

  const refresh: InkTargetService['refresh'] = (target) => {
    if (driven() !== target) {
      return;
    }
    announce();
  };

  return {
    attach,
    bus,
    choose,
    chooseBackground: (background) => driven()?.useBackground?.(background),
    current,
    offer,
    refresh,
    run: (command) => driven()?.runInk(command),
  };
};

export const inkTargets: InkTargetService = createInkTargetService({
  keep: (chosen) => settings.set('ink', chosen),
  keepRecentColors: (colors) => settings.set('recentColors', colors),
  kept: () => settings.get('ink'),
  keptRecentColors: () => settings.get('recentColors'),
});
