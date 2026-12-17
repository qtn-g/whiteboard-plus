import { Bus } from '@jadis/core';

import { DEFAULT_INK_SETTINGS } from '../../ink/ink.constants';
import { settings } from '../settings/settings.service';

import type { InkSettings } from '../../types/ink.types';
import type {
  InkDockView,
  InkTarget,
  InkTargetDependencies,
  InkTargetEvents,
  InkTargetService,
} from '../../types/ink-target.types';

/**
 * One dock drives the ink of one pane at a time: the focused one. The pane attaches its ink when it gains focus, or
 * starts drawing over its app; the dock's tool, colour and width go to every ink attached, and its commands to the
 * one attached now.
 */
export const createInkTargetService = ({ keep, kept }: InkTargetDependencies): InkTargetService => {
  const bus = new Bus<InkTargetEvents>();
  let attached: InkTarget | undefined;
  let chosen: InkSettings | undefined;

  // Read when first needed: the settings are loaded at start, after this module.
  const settingsNow = (): InkSettings => chosen ?? kept() ?? DEFAULT_INK_SETTINGS;

  const current = (): InkDockView => ({ settings: settingsNow(), target: attached?.inkState() });

  const announce = (): void => {
    bus.emit('change', current());
  };

  const detach = (target: InkTarget): void => {
    if (attached !== target) {
      return;
    }
    attached = undefined;
    announce();
  };

  const attach: InkTargetService['attach'] = (target, signal) => {
    if (signal.aborted) {
      return;
    }
    attached = target;
    target.useInkSettings(settingsNow());
    signal.addEventListener('abort', () => detach(target), { once: true });
    announce();
  };

  const choose: InkTargetService['choose'] = (change) => {
    const next = { ...settingsNow(), ...change };
    chosen = next;
    keep(next);
    attached?.useInkSettings(next);
    announce();
  };

  const refresh: InkTargetService['refresh'] = (target) => {
    if (attached !== target) {
      return;
    }
    announce();
  };

  return {
    attach,
    bus,
    choose,
    current,
    refresh,
    run: (command) => attached?.runInk(command),
  };
};

export const inkTargets: InkTargetService = createInkTargetService({
  keep: (chosen) => settings.set('ink', chosen),
  kept: () => settings.get('ink'),
});
