import { createElement } from '@jadis/core';
import { registerIcons } from '@syware/jlib';
import { ScreenShare } from 'lucide';

import { SCREEN_APP_ID, SCREEN_ICON } from './screen.constants';
import { WbScreenApp } from './screen-app';

import type { AppManifest } from '../../types/app.types';

registerIcons({ [SCREEN_ICON]: ScreenShare });

export const screenApp: AppManifest = {
  canAnnotate: true,
  create: (context) => createElement(WbScreenApp, { props: { appContext: context } }),
  icon: SCREEN_ICON,
  id: SCREEN_APP_ID,
  titleKey: 'apps.screen.title',
};
