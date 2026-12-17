import { createElement } from '@jadis/core';
import { registerIcons } from '@syware/jlib';
import { LayoutGrid } from 'lucide';

import { LAUNCHER_APP_ID } from '../../shared.constants';
import { LAUNCHER_ICON } from './launcher.constants';
import { LauncherApp } from './launcher-app';

import type { AppManifest } from '../../types/app.types';

registerIcons({ [LAUNCHER_ICON]: LayoutGrid });

export const launcherApp: AppManifest = {
  canAnnotate: false,
  create: (context) => createElement(LauncherApp, { props: { appContext: context } }),
  icon: LAUNCHER_ICON,
  id: LAUNCHER_APP_ID,
  titleKey: 'apps.launcher.title',
};
