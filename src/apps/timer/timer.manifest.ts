import { createElement } from '@jadis/core';

import { TIMER_APP_ID, TIMER_ICON } from './timer.constants';
import { WbTimerApp } from './timer-app';

import type { AppManifest } from '../../types/app.types';

export const timerApp: AppManifest = {
  create: (context) => createElement(WbTimerApp, { props: { appContext: context } }),
  descriptionKey: 'apps.timer.description',
  icon: TIMER_ICON,
  id: TIMER_APP_ID,
  titleKey: 'apps.timer.title',
};
