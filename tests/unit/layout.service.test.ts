import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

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
  // A new controller for each test: an aborted signal registers no listener at all.
  let controller = new AbortController();

  beforeEach(() => {
    controller = new AbortController();
  });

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

  it('announces a change a listener makes after the one it hears, to every listener in order', () => {
    const service = createLayoutService(createInitialLayout());
    const heard: string[] = [];
    service.bus.register(
      'change',
      (state) => {
        heard.push(`first:${state.mode}`);
        service.openApp(WHITEBOARD);
      },
      controller.signal,
    );
    service.bus.register(
      'change',
      (state) => heard.push(`second:${state.mode}:${state.panes[1]?.appId}`),
      controller.signal,
    );

    service.split();

    expect(heard).toEqual([
      'first:split',
      `second:split:${LAUNCHER_APP_ID}`,
      'first:split',
      `second:split:${WHITEBOARD}`,
    ]);
    expect(service.current().panes[1]?.appId).toBe(WHITEBOARD);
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
