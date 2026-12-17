import { describe, expect, it } from 'vitest';

import { findApp, findAppOrLauncher, listApps, registerApps } from '../../src/apps/registry';
import { LAUNCHER_APP_ID } from '../../src/shared.constants';

import type { AppManifest } from '../../src/types/app.types';

const manifestOf = (id: string): AppManifest => ({
  create: () => document.createElement('div'),
  descriptionKey: 'apps.launcher.description',
  icon: 'square',
  id,
  titleKey: 'apps.launcher.title',
});

const LAUNCHER = manifestOf(LAUNCHER_APP_ID);
const TIMER = manifestOf('timer');

describe('app registry', () => {
  registerApps([LAUNCHER, TIMER]);

  it('lists the apps in the order they were registered, once each', () => {
    registerApps([TIMER]);

    expect(listApps()).toEqual([LAUNCHER, TIMER]);
  });

  it('finds an app by its id', () => {
    expect(findApp('timer')).toEqual({ ok: true, value: TIMER });
  });

  it('says when no app has the id', () => {
    expect(findApp('gone')).toEqual({ error: 'unknown-app', ok: false });
  });

  it('gives the launcher for an app that is gone', () => {
    expect(findAppOrLauncher('gone')).toBe(LAUNCHER);
    expect(findAppOrLauncher('timer')).toBe(TIMER);
  });
});
