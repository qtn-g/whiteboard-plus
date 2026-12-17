import { createElement } from '@jadis/core';
import { registerIcons } from '@syware/jlib';
import { Presentation } from 'lucide';

import { WHITEBOARD_APP_ID, WHITEBOARD_ICON } from './whiteboard.constants';
import { WbWhiteboardApp } from './whiteboard-app';

import type { AppManifest } from '../../types/app.types';

registerIcons({ [WHITEBOARD_ICON]: Presentation });

export const whiteboardApp: AppManifest = {
  canAnnotate: false,
  create: (context) => createElement(WbWhiteboardApp, { props: { appContext: context } }),
  icon: WHITEBOARD_ICON,
  id: WHITEBOARD_APP_ID,
  titleKey: 'apps.whiteboard.title',
};
