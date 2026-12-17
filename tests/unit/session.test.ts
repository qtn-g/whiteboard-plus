import { beforeAll, describe, expect, it } from 'vitest';

import { launcherApp } from '../../src/apps/launcher/launcher.manifest';
import { registerApps } from '../../src/apps/registry';
import { whiteboardApp } from '../../src/apps/whiteboard/whiteboard.manifest';
import { createInitialLayout } from '../../src/services/layout/layout.rules';
import { createLayoutService } from '../../src/services/layout/layout.service';
import { keepLayout } from '../../src/services/storage/session';

import type { LayoutState } from '../../src/types/layout.types';
import type { Settings, SettingsService } from '../../src/types/storage.types';

const KEPT: LayoutState = {
  focusedPaneId: 'pane-2',
  mode: 'split',
  panes: [
    { appId: 'whiteboard', id: 'pane-1' },
    { appId: 'gone', id: 'pane-2' },
  ],
  ratio: 0.7,
};

const memorySettings = (initial: Partial<Settings>): SettingsService => {
  let kept = initial;
  return {
    get: (key) => kept[key],
    load: () => Promise.resolve({ ok: true, value: undefined }),
    set: (key, value) => {
      kept = { ...kept, [key]: value };
    },
  };
};

describe('keepLayout', () => {
  beforeAll(() => {
    registerApps([launcherApp, whiteboardApp]);
  });

  it('puts back the panes of the last visit, the launcher where an app is gone', () => {
    const layout = createLayoutService(createInitialLayout());

    keepLayout({ layout, settings: memorySettings({ layout: KEPT }), signal: new AbortController().signal });

    expect(layout.current()).toEqual({
      ...KEPT,
      panes: [
        { appId: 'whiteboard', id: 'pane-1' },
        { appId: launcherApp.id, id: 'pane-2' },
      ],
    });
  });

  it('keeps each new layout', () => {
    const layout = createLayoutService(createInitialLayout());
    const settings = memorySettings({});
    keepLayout({ layout, settings, signal: new AbortController().signal });

    layout.split();

    expect(settings.get('layout')).toEqual(layout.current());
  });
});
