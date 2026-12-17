import { findApp } from '../../apps/registry';
import { withKnownApps } from '../layout/layout.rules';

import type { LayoutService } from '../../types/layout.types';
import type { SettingsService } from '../../types/storage.types';

/** Shows the panes of the last visit, then keeps every new layout: a reload during a lesson changes nothing. */
export const keepLayout = ({
  layout,
  settings,
  signal,
}: {
  readonly layout: LayoutService;
  readonly settings: SettingsService;
  readonly signal: AbortSignal;
}): void => {
  layout.bus.register('change', (state) => settings.set('layout', state), signal);
  const kept = settings.get('layout');
  if (!kept) {
    return;
  }
  layout.restore(withKnownApps(kept, (appId) => findApp(appId).ok));
};

/** Asks the browser to keep the database even when the Mac runs short of space: boards are a teacher's work. */
export const askToKeepStorage = async (): Promise<void> => {
  if (!('storage' in navigator && typeof navigator.storage.persist === 'function')) {
    return;
  }
  if (await navigator.storage.persisted()) {
    return;
  }
  await navigator.storage.persist();
};
