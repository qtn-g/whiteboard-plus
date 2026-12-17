import { createElement } from '@jadis/core';
import { registerIcons } from '@syware/jlib';
import { Presentation } from 'lucide';

import { PlaceholderApp } from '../placeholder-app';
import { WHITEBOARD_APP_ID, WHITEBOARD_ICON } from './whiteboard.constants';

import type { AppManifest } from '../../types/app.types';

registerIcons({ [WHITEBOARD_ICON]: Presentation });

// A placeholder until the drawing phase.
export const whiteboardApp: AppManifest = {
  create: () =>
    createElement(PlaceholderApp, {
      props: {
        content: {
          headingKey: 'apps.whiteboard.placeholderHeading',
          icon: WHITEBOARD_ICON,
          textKey: 'apps.whiteboard.placeholderText',
        },
      },
    }),
  icon: WHITEBOARD_ICON,
  id: WHITEBOARD_APP_ID,
  titleKey: 'apps.whiteboard.title',
};
