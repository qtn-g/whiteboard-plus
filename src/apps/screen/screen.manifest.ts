import { createElement } from '@jadis/core';
import { registerIcons } from '@syware/jlib';
import { ScreenShare } from 'lucide';

import { PlaceholderApp } from '../placeholder-app';
import { SCREEN_APP_ID, SCREEN_ICON } from './screen.constants';

import type { AppManifest } from '../../types/app.types';

registerIcons({ [SCREEN_ICON]: ScreenShare });

// A placeholder until the screen-sharing phase.
export const screenApp: AppManifest = {
  create: () =>
    createElement(PlaceholderApp, {
      props: {
        content: {
          headingKey: 'apps.screen.placeholderHeading',
          icon: SCREEN_ICON,
          textKey: 'apps.screen.placeholderText',
        },
      },
    }),
  icon: SCREEN_ICON,
  id: SCREEN_APP_ID,
  titleKey: 'apps.screen.title',
};
