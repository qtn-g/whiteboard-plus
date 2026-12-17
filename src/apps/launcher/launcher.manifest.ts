import { createElement } from '@jadis/core';

import { LAUNCHER_APP_ID } from '../../shared.constants';
import { LAUNCHER_ICON } from './launcher.constants';
import { LauncherApp } from './launcher-app';

import type { AppManifest } from '../../types/app.types';

export const launcherApp: AppManifest = {
  create: (context) => createElement(LauncherApp, { props: { appContext: context } }),
  descriptionKey: 'apps.launcher.description',
  icon: LAUNCHER_ICON,
  id: LAUNCHER_APP_ID,
  titleKey: 'apps.launcher.title',
};
