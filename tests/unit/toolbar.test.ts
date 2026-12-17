import { Jadis } from '@jadis/core';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { i18n } from '../../src/i18n/i18n';
import { inkGuard } from '../../src/services/ink-guard/ink-guard.service';
import { layout } from '../../src/services/layout/layout.service';
import { screenShare } from '../../src/services/screen-share/screen-share.service';
import { settings } from '../../src/services/settings/settings.service';
import { LAUNCHER_APP_ID } from '../../src/shared.constants';
import { WbToolbar } from '../../src/shell/toolbar';
import { fakeDevices, flush, sharing, stubMediaDevices, stubModalDialogs } from './support/fake-capture';

import type { JlButton, JlSegmented } from '@syware/jlib';
import type { AppLocale } from '../../src/types/i18n.types';

const WHITEBOARD = 'whiteboard';

const SCREEN = 'screen';

const buttonOf = (toolbar: WbToolbar, selector: string): JlButton | null | undefined =>
  toolbar.shadowRoot?.querySelector<JlButton>(selector);

const presetsOf = (toolbar: WbToolbar): JlButton[] => [
  ...(toolbar.shadowRoot?.querySelectorAll<JlButton>('.presets jl-button') ?? []),
];

const splitControlsOf = (toolbar: WbToolbar): HTMLElement | null | undefined =>
  toolbar.shadowRoot?.querySelector<HTMLElement>('.split-controls');

const press = (button: JlButton | null | undefined): void => {
  button?.events.emit('press');
};

const renderToolbar = async (): Promise<WbToolbar> => {
  const toolbar = document.body.appendChild(new WbToolbar());
  await Jadis.settled();
  return toolbar;
};

// The toolbar follows the app's one layout service: each test starts from one pane.
describe('wb-toolbar', () => {
  beforeAll(() => {
    stubModalDialogs();
    stubMediaDevices(fakeDevices(sharing));
  });

  beforeEach(() => {
    layout.unsplit(layout.current().focusedPaneId);
    layout.openApp(LAUNCHER_APP_ID);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    screenShare.stop();
    document.body.replaceChildren();
    await i18n.setLocale('fr');
  });

  it('splits from one pane, and shows the split controls', async () => {
    const toolbar = await renderToolbar();
    expect(splitControlsOf(toolbar)?.hidden).toBe(true);
    expect(buttonOf(toolbar, '.split-toggle')?.label.get()).toBe('Diviser');

    press(buttonOf(toolbar, '.split-toggle'));

    expect(layout.current().mode).toBe('split');
    expect(splitControlsOf(toolbar)?.hidden).toBe(false);
    expect(buttonOf(toolbar, '.split-toggle')?.label.get()).toBe('Plein écran');
  });

  it('keeps the focused pane when it unsplits', async () => {
    layout.split();
    const [left] = layout.current().panes;
    layout.focus(left?.id ?? '');
    const toolbar = await renderToolbar();

    press(buttonOf(toolbar, '.split-toggle'));

    expect(layout.current().mode).toBe('single');
    expect(layout.current().panes.map((pane) => pane.id)).toEqual([left?.id]);
  });

  it('applies a preset and marks it as chosen, the others not', async () => {
    layout.split();
    const toolbar = await renderToolbar();
    const [thirty, fifty, seventy] = presetsOf(toolbar);

    press(seventy);

    expect(layout.current().ratio).toBe(0.7);
    expect([thirty, fifty, seventy].map((button) => button?.variant.get())).toEqual([
      'secondary',
      'secondary',
      'primary',
    ]);
  });

  it('marks no preset after a ratio of its own', async () => {
    layout.split();
    const toolbar = await renderToolbar();

    layout.setRatio(0.42);

    expect(presetsOf(toolbar).map((button) => button.variant.get())).toEqual(['secondary', 'secondary', 'secondary']);
  });

  it('swaps the panes', async () => {
    layout.split();
    const ids = layout.current().panes.map((pane) => pane.id);
    const toolbar = await renderToolbar();

    press(buttonOf(toolbar, '.swap'));

    expect(layout.current().panes.map((pane) => pane.id)).toEqual(ids.toReversed());
  });

  it('shares the screen at once after a first share, and shows it on the left beside the app in use', async () => {
    // The tip shows before the app's first capture only: the share dialog's tests cover it.
    await screenShare.start();
    screenShare.stop();
    layout.openApp(WHITEBOARD);
    const toolbar = await renderToolbar();

    press(buttonOf(toolbar, '.share'));
    await flush();

    const state = layout.current();
    expect(screenShare.current()).toBeDefined();
    expect(state.panes.map((pane) => pane.appId)).toEqual([SCREEN, WHITEBOARD]);
    expect(state.focusedPaneId).toBe(state.panes[0]?.id);
  });

  it('shows the screen in the launcher pane after a split, keeping the app in use', async () => {
    await screenShare.start();
    layout.openApp(WHITEBOARD);
    layout.split();
    const toolbar = await renderToolbar();

    press(buttonOf(toolbar, '.share'));

    expect(layout.current().panes.map((pane) => pane.appId)).toEqual([WHITEBOARD, SCREEN]);
  });

  it('offers "stop" only while the screen is shared, and stops it', async () => {
    const toolbar = await renderToolbar();
    expect(buttonOf(toolbar, '.stop-share')?.hidden).toBe(true);
    await screenShare.start();
    expect(buttonOf(toolbar, '.stop-share')?.hidden).toBe(false);

    press(buttonOf(toolbar, '.stop-share'));

    expect(screenShare.current()).toBeUndefined();
    expect(buttonOf(toolbar, '.stop-share')?.hidden).toBe(true);
  });

  it('asks before the screen replaces a pane with ink, and shares nothing when the teacher keeps it', async () => {
    const ask = vi.spyOn(inkGuard, 'ask').mockResolvedValue(false);
    await screenShare.start();
    screenShare.stop();
    layout.openApp(WHITEBOARD);
    layout.split(WHITEBOARD);
    const [drawn] = layout.current().panes;
    const tracking = new AbortController();
    inkGuard.track({ hasInk: () => true, paneId: () => drawn?.id }, tracking.signal);
    layout.focus(layout.current().panes[1]?.id ?? '');
    const toolbar = await renderToolbar();

    press(buttonOf(toolbar, '.share'));
    await flush();

    expect(ask).toHaveBeenCalledOnce();
    expect(screenShare.current()).toBeUndefined();
    expect(layout.current().panes.map((pane) => pane.appId)).toEqual([WHITEBOARD, WHITEBOARD]);
    tracking.abort();
  });

  it('asks before unsplitting drops a pane with ink, and unsplits once the teacher agrees', async () => {
    const ask = vi.spyOn(inkGuard, 'ask').mockResolvedValue(true);
    layout.openApp(WHITEBOARD);
    layout.split(SCREEN);
    const [drawn] = layout.current().panes;
    const tracking = new AbortController();
    inkGuard.track({ hasInk: () => true, paneId: () => drawn?.id }, tracking.signal);
    const toolbar = await renderToolbar();

    press(buttonOf(toolbar, '.split-toggle'));
    await flush();

    expect(ask).toHaveBeenCalledOnce();
    expect(layout.current().panes.map((pane) => pane.appId)).toEqual([SCREEN]);
    tracking.abort();
  });

  it('speaks German once chosen, and remembers it for the next visit', async () => {
    // Watched, not written: the setting would stay German for the tests after this one.
    const keep = vi.spyOn(settings, 'set').mockImplementation(() => undefined);
    const toolbar = await renderToolbar();
    const language = toolbar.shadowRoot?.querySelector<JlSegmented<AppLocale>>('.language');
    expect(language?.options.get().map((option) => option.label)).toEqual(['FR', 'DE']);

    language?.events.emit('change', 'de');
    await vi.waitFor(() => expect(buttonOf(toolbar, '.share')?.label.get()).toBe('Bildschirm freigeben'));

    expect(keep).toHaveBeenCalledWith('locale', 'de');
    expect(language?.value.get()).toBe('de');
    expect(document.documentElement.lang).toBe('de');
    await i18n.setLocale('fr');
    expect(buttonOf(toolbar, '.share')?.label.get()).toBe('Partager l’écran');
  });
});
