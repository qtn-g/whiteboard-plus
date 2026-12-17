import { createElement } from '@jadis/core';

import { WHITEBOARD_APP_ID, WHITEBOARD_ICON } from './whiteboard.constants';
import { WbWhiteboardApp } from './whiteboard-app';

import type { AppManifest } from '../../types/app.types';

export const whiteboardApp: AppManifest = {
  canAnnotate: false,
  create: (context) => createElement(WbWhiteboardApp, { props: { appContext: context } }),
  icon: WHITEBOARD_ICON,
  id: WHITEBOARD_APP_ID,
  titleKey: 'apps.whiteboard.title',
};
