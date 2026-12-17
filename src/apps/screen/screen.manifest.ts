import { createElement } from '@jadis/core';

import { SCREEN_APP_ID, SCREEN_ICON } from './screen.constants';
import { WbScreenApp } from './screen-app';

import type { AppManifest } from '../../types/app.types';

export const screenApp: AppManifest = {
  create: (context) => createElement(WbScreenApp, { props: { appContext: context } }),
  descriptionKey: 'apps.screen.description',
  icon: SCREEN_ICON,
  id: SCREEN_APP_ID,
  titleKey: 'apps.screen.title',
};
