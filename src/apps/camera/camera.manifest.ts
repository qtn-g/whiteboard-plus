import { createElement } from '@jadis/core';

import { CAMERA_APP_ID, CAMERA_ICON } from './camera.constants';
import { WbCameraApp } from './camera-app';

import type { AppManifest } from '../../types/app.types';

export const cameraApp: AppManifest = {
  create: (context) => createElement(WbCameraApp, { props: { appContext: context } }),
  descriptionKey: 'apps.camera.description',
  icon: CAMERA_ICON,
  id: CAMERA_APP_ID,
  titleKey: 'apps.camera.title',
};
