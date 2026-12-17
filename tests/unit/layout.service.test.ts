import { afterEach, describe, expect, it, vi } from 'vitest';

import { createInitialLayout } from '../../src/services/layout/layout.rules';
import { createLayoutService } from '../../src/services/layout/layout.service';
import { LAUNCHER_APP_ID } from '../../src/shared.constants';

import type { LayoutService, LayoutState } from '../../src/types/layout.types';

const WHITEBOARD = 'whiteboard';

const listen = (service: LayoutService, signal: AbortSignal): ((state: LayoutState) => void) => {
  const onChange = vi.fn<(state: LayoutState) => void>();
  service.bus.register('change', onChange, signal);
  return onChange;
};

describe('layout service', () => {
  const controller = new AbortController();

  afterEach(() => controller.abort());

  it('opens an app in the focused pane by default, and announces it', () => {
    const service = createLayoutService(createInitialLayout());
    const onChange = listen(service, controller.signal);

    service.openApp(WHITEBOARD);

    expect(service.current().panes[0]?.appId).toBe(WHITEBOARD);
    expect(onChange).toHaveBeenCalledExactlyOnceWith(service.current());
  });

  it('splits on the launcher by default', () => {
    const service = createLayoutService(createInitialLayout());

    service.split();

    expect(service.current().mode).toBe('split');
    expect(service.current().panes[1]?.appId).toBe(LAUNCHER_APP_ID);
  });

  it('goes through a whole lesson: split, open, resize, swap, unsplit', () => {
    const service = createLayoutService(createInitialLayout());
    service.openApp(WHITEBOARD);
    service.split();
    const right = service.current().focusedPaneId;
    service.openApp('screen', right);
    service.setRatio(0.7);
    service.swap();
    service.unsplit(right);

    expect(service.current()).toEqual({
      focusedPaneId: right,
      mode: 'single',
      panes: [{ appId: 'screen', id: right }],
      ratio: 0.7,
    });
  });

  it('announces nothing when a command changes nothing', () => {
    const service = createLayoutService(createInitialLayout());
    const onChange = listen(service, controller.signal);

    service.swap();
    service.unsplit(service.current().focusedPaneId);
    service.focus('pane-9');
    service.openApp(LAUNCHER_APP_ID);

    expect(onChange).not.toHaveBeenCalled();
  });
});
