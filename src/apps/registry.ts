import { LAUNCHER_APP_ID } from '../shared.constants';

import type { AppId, AppLookupError, AppManifest } from '../types/app.types';
import type { Result } from '../types/result.types';

const manifests = new Map<AppId, AppManifest>();

/** Adds apps to the registry, in the order the launcher lists them. Registering an app again replaces it. */
export const registerApps = (apps: readonly AppManifest[]): void => {
  apps.forEach((app) => {
    manifests.set(app.id, app);
  });
};

export const listApps = (): readonly AppManifest[] => [...manifests.values()];

/** An app by its id: a layout saved by an older version may name an app that is gone. */
export const findApp = (id: AppId): Result<AppManifest, AppLookupError> => {
  const app = manifests.get(id);
  return app ? { ok: true, value: app } : { error: 'unknown-app', ok: false };
};

/** The app a pane shows: the one asked for, or the launcher when there is none of that id. */
export const findAppOrLauncher = (id: AppId): AppManifest => {
  const found = findApp(id);
  if (found.ok) {
    return found.value;
  }
  const launcher = manifests.get(LAUNCHER_APP_ID);
  if (!launcher) {
    throw new Error('The launcher app is not registered.');
  }
  return launcher;
};
