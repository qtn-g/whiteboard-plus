import { Jadis } from '@jadis/core';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { launcherApp } from '../../src/apps/launcher/launcher.manifest';
import { registerApps } from '../../src/apps/registry';
import { screenApp } from '../../src/apps/screen/screen.manifest';
import { whiteboardApp } from '../../src/apps/whiteboard/whiteboard.manifest';
import { inkGuard } from '../../src/services/ink-guard/ink-guard.service';
import { inkTargets } from '../../src/services/ink-target/ink-target.service';
import { LAYOUT_RATIO } from '../../src/services/layout/layout.constants';
import { layout } from '../../src/services/layout/layout.service';
import { screenShare } from '../../src/services/screen-share/screen-share.service';
import { WbShell } from '../../src/shell/shell';
import { fakeDevices, flush, sharing, stubMediaDevices, stubModalDialogs } from './support/fake-capture';
import { pointer } from './support/pointer';

import type { JlButton, JlSplitView } from '@syware/jlib';
import type { WbInkLayer } from '../../src/ink/ink-layer';
import type { WbDock } from '../../src/shell/dock';
import type { WbPane } from '../../src/shell/pane';

const panesOf = (shell: WbShell): WbPane[] => [
  ...(shell.shadowRoot?.querySelectorAll<WbPane>('jl-split-view > wb-pane') ?? []),
];

const paneById = (shell: WbShell, id: string | undefined): WbPane | undefined =>
  panesOf(shell).find((pane) => pane.pane.get()?.id === id);

const barButtonOf = (pane: WbPane | undefined, selector: string): JlButton | null | undefined =>
  pane?.shadowRoot?.querySelector<JlButton>(selector);

const nameOf = (button: JlButton | null | undefined): string | null | undefined =>
  button?.querySelector('.name')?.textContent;

const appOf = (pane: WbPane | undefined): Element | null | undefined =>
  pane?.shadowRoot?.querySelector('.app')?.firstElementChild;

const dockButtonOf = (shell: WbShell, selector: string): JlButton | null | undefined =>
  shell.shadowRoot?.querySelector<WbDock>('wb-dock')?.shadowRoot?.querySelector<JlButton>(selector);

/** The whiteboard on the left, the shared screen on the right, focused. */
const shareBesideBoard = async () => {
  layout.unsplit(layout.current().focusedPaneId);
  layout.openApp(whiteboardApp.id);
  layout.split(screenApp.id);
  const shell = document.body.appendChild(new WbShell());
  await Jadis.settled();
  await screenShare.start();
  const [board, screen] = layout.current().panes;
  return { board, screen, shell };
};

// The shell follows the app's one layout service: each test sets the layout it starts from.
describe('wb-shell', () => {
  beforeAll(() => {
    registerApps([launcherApp, whiteboardApp, screenApp]);
    stubModalDialogs();
    stubMediaDevices(fakeDevices(sharing));
    // jsdom draws nothing: the ink surfaces skip painting without a 2D context.
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    screenShare.stop();
    document.body.replaceChildren();
  });

  it('shows one pane on the launcher, then two once split', async () => {
    layout.unsplit(layout.current().focusedPaneId);
    layout.openApp(launcherApp.id);
    const shell = document.body.appendChild(new WbShell());
    await Jadis.settled();

    expect(panesOf(shell).map((pane) => pane.slot)).toEqual(['start']);
    expect(appOf(panesOf(shell)[0])?.localName).toBe('wb-launcher-app');

    layout.split();

    expect(panesOf(shell).map((pane) => pane.slot)).toEqual(['start', 'end']);
  });

  it('swaps the panes by their slots, each app keeping its element', async () => {
    layout.split();
    const shell = document.body.appendChild(new WbShell());
    await Jadis.settled();
    layout.openApp(whiteboardApp.id, layout.current().panes[0]?.id);
    const [left, right] = panesOf(shell);
    const leftApp = appOf(left);

    layout.swap();

    expect(left?.slot).toBe('end');
    expect(right?.slot).toBe('start');
    expect(appOf(left)).toBe(leftApp);
  });

  it('removes a closed pane and its app, the other pane taking the whole width', async () => {
    layout.split();
    const shell = document.body.appendChild(new WbShell());
    await Jadis.settled();
    const [kept, closed] = layout.current().panes;
    const keptPane = panesOf(shell).find((pane) => pane.pane.get()?.id === kept?.id);
    const keptApp = appOf(keptPane);

    layout.unsplit(kept?.id ?? '');

    expect(panesOf(shell)).toEqual([keptPane]);
    expect(keptPane?.slot).toBe('start');
    expect(appOf(keptPane)).toBe(keptApp);
    expect(panesOf(shell).some((pane) => pane.pane.get()?.id === closed?.id)).toBe(false);
  });

  it('shows "change" on an app, not on the launcher, and opens the launcher in that pane', async () => {
    layout.split();
    const shell = document.body.appendChild(new WbShell());
    await Jadis.settled();
    const [left] = layout.current().panes;
    layout.openApp(whiteboardApp.id, left?.id);
    const pane = paneById(shell, left?.id);
    expect(barButtonOf(pane, '.change-app')?.hidden).toBe(false);

    barButtonOf(pane, '.change-app')?.events.emit('press');

    expect(layout.current().panes[0]?.appId).toBe(launcherApp.id);
    expect(barButtonOf(pane, '.change-app')?.hidden).toBe(true);
  });

  it('closes a pane from its bar, keeping the other one, and offers no close with one pane', async () => {
    layout.split();
    const shell = document.body.appendChild(new WbShell());
    await Jadis.settled();
    const [left, right] = layout.current().panes;

    barButtonOf(paneById(shell, left?.id), '.close')?.events.emit('press');

    expect(layout.current().panes.map((pane) => pane.id)).toEqual([right?.id]);
    expect(barButtonOf(paneById(shell, right?.id), '.close')?.hidden).toBe(true);
  });

  it('focuses a pane on a tap anywhere in it, even inside its app', async () => {
    layout.split();
    const shell = document.body.appendChild(new WbShell());
    await Jadis.settled();
    const [left] = layout.current().panes;
    const pane = paneById(shell, left?.id);

    appOf(pane)?.dispatchEvent(new Event('pointerdown', { bubbles: true, composed: true }));

    expect(layout.current().focusedPaneId).toBe(left?.id);
    expect(pane?.classList.contains('focused')).toBe(true);
  });

  it('goes back to half and half when the divider is double tapped', async () => {
    layout.split();
    layout.setRatio(0.7);
    const shell = document.body.appendChild(new WbShell());
    await Jadis.settled();

    shell.shadowRoot?.querySelector<JlSplitView>('jl-split-view')?.reset();
    await Jadis.settled();

    expect(layout.current().ratio).toBe(LAYOUT_RATIO.default);
  });

  it('moves the divider by 5 % with the arrow keys, and to either end with Home and End', async () => {
    layout.split();
    layout.setRatio(LAYOUT_RATIO.default);
    const shell = document.body.appendChild(new WbShell());
    await Jadis.settled();
    const split = shell.shadowRoot?.querySelector<JlSplitView>('jl-split-view');
    // From the divider itself, as the browser sends it: the shell takes the arrows, the split view the rest.
    const divider = split?.shadowRoot?.querySelector('.divider');
    const key = (name: string): void => {
      divider?.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, composed: true, key: name }));
    };

    key('ArrowRight');
    expect(layout.current().ratio).toBe(0.55);
    key('ArrowLeft');
    key('ArrowLeft');
    expect(layout.current().ratio).toBe(0.45);
    key('End');
    await Jadis.settled();
    expect(layout.current().ratio).toBe(LAYOUT_RATIO.max);
    key('Home');
    await Jadis.settled();
    expect(layout.current().ratio).toBe(LAYOUT_RATIO.min);
  });

  it('gives the dock the ink of the focused pane only', async () => {
    layout.unsplit(layout.current().focusedPaneId);
    layout.openApp(whiteboardApp.id);
    layout.split(launcherApp.id);
    const [left, right] = layout.current().panes;
    layout.focus(left?.id ?? '');
    const shell = document.body.appendChild(new WbShell());
    await Jadis.settled();
    const whiteboard = appOf(paneById(shell, left?.id));
    expect(inkTargets.current().target).toBeDefined();

    inkTargets.run('clear');
    layout.focus(right?.id ?? '');
    expect(inkTargets.current().target).toBeUndefined();

    layout.focus(left?.id ?? '');
    expect(whiteboard?.localName).toBe('wb-whiteboard-app');
    expect(inkTargets.current().target).toEqual({ canRedo: false, canUndo: false, frame: 'none', isEmpty: true });
  });

  it('gives the dock the ink over the screen while drawing, with its frame', async () => {
    layout.unsplit(layout.current().focusedPaneId);
    layout.openApp(screenApp.id);
    const shell = document.body.appendChild(new WbShell());
    await Jadis.settled();
    const [pane] = panesOf(shell);
    expect(inkTargets.current().target).toBeUndefined();

    barButtonOf(pane, '.draw')?.events.emit('press');
    expect(inkTargets.current().target?.frame).toBe('unavailable');

    barButtonOf(pane, '.draw')?.events.emit('press');
    expect(inkTargets.current().target).toBeUndefined();
  });

  it('offers "draw" over the screen, not over the launcher nor the whiteboard', async () => {
    layout.unsplit(layout.current().focusedPaneId);
    layout.openApp(launcherApp.id);
    layout.split(screenApp.id);
    const shell = document.body.appendChild(new WbShell());
    await Jadis.settled();
    const [launcherPane, screenPane] = layout.current().panes.map((pane) => paneById(shell, pane.id));

    expect(barButtonOf(launcherPane, '.draw')?.hidden).toBe(true);
    expect(barButtonOf(screenPane, '.draw')?.hidden).toBe(false);
    layout.openApp(whiteboardApp.id, layout.current().panes[0]?.id);
    expect(barButtonOf(launcherPane, '.draw')?.hidden).toBe(true);
  });

  it('draws over the screen with its video, stops drawing, and drops the ink with the app', async () => {
    layout.unsplit(layout.current().focusedPaneId);
    layout.openApp(screenApp.id);
    const shell = document.body.appendChild(new WbShell());
    await Jadis.settled();
    const [pane] = panesOf(shell);
    const layerOf = (): WbInkLayer | null | undefined => pane?.shadowRoot?.querySelector<WbInkLayer>('wb-ink-layer');
    const draw = barButtonOf(pane, '.draw');

    draw?.events.emit('press');
    const layer = layerOf();
    expect(layer?.hidden).toBe(false);
    expect(layer?.frameSource).toBe(appOf(pane));
    expect(nameOf(draw)).toBe('Terminer');

    draw?.events.emit('press');
    expect(layerOf()).toBe(layer);
    expect(layer?.hidden).toBe(true);
    expect(nameOf(draw)).toBe('Dessiner');

    draw?.events.emit('press');
    layout.openApp(launcherApp.id);
    expect(layerOf()).toBeNull();
    expect(nameOf(draw)).toBe('Dessiner');
  });

  it('changes app at once from a drawn whiteboard, as it is kept, and asks before losing ink over the screen', async () => {
    const ask = vi.spyOn(inkGuard, 'ask').mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    layout.unsplit(layout.current().focusedPaneId);
    layout.openApp(whiteboardApp.id);
    const shell = document.body.appendChild(new WbShell());
    await Jadis.settled();
    const [pane] = panesOf(shell);
    const changeApp = async (): Promise<void> => {
      barButtonOf(pane, '.change-app')?.events.emit('press');
      await flush();
    };
    const draw = (surface: Element | null | undefined): void => {
      const canvas = surface?.shadowRoot?.querySelector('.live');
      if (!canvas) {
        throw new Error('No canvas to draw on.');
      }
      pointer(canvas).down([10, 10]);
      pointer(canvas).up([10, 10]);
    };

    draw(pane?.shadowRoot?.querySelector('wb-whiteboard-app')?.shadowRoot?.querySelector('wb-ink-surface'));
    await changeApp();
    expect(ask).not.toHaveBeenCalled();
    expect(layout.current().panes[0]?.appId).toBe(launcherApp.id);

    layout.openApp(screenApp.id);
    await Jadis.settled();
    barButtonOf(pane, '.draw')?.events.emit('press');
    await Jadis.settled();
    const layer = pane?.shadowRoot?.querySelector<WbInkLayer>('wb-ink-layer');
    draw(layer?.shadowRoot?.querySelector('wb-ink-surface'));

    await changeApp();
    expect(layout.current().panes[0]?.appId).toBe(screenApp.id);
    await changeApp();
    expect(ask).toHaveBeenCalledTimes(2);
    expect(layout.current().panes[0]?.appId).toBe(launcherApp.id);
  });
  describe('stops the share whatever closes its pane', () => {
    it("with the pane's ×", async () => {
      const { screen, shell } = await shareBesideBoard();

      barButtonOf(paneById(shell, screen?.id), '.close')?.events.emit('press');
      await flush();

      expect(layout.current().panes.map((pane) => pane.appId)).toEqual([whiteboardApp.id]);
      expect(screenShare.current()).toBeUndefined();
    });

    it('with "Plein écran" on the other pane', async () => {
      const { board, shell } = await shareBesideBoard();
      layout.focus(board?.id ?? '');

      dockButtonOf(shell, '.unsplit')?.events.emit('press');
      await flush();

      expect(layout.current().panes.map((pane) => pane.appId)).toEqual([whiteboardApp.id]);
      expect(screenShare.current()).toBeUndefined();
    });

    it('with "Changer" on the screen pane', async () => {
      const { screen, shell } = await shareBesideBoard();

      barButtonOf(paneById(shell, screen?.id), '.change-app')?.events.emit('press');
      await flush();

      expect(layout.current().panes[1]?.appId).toBe(launcherApp.id);
      expect(screenShare.current()).toBeUndefined();
    });

    it('with "Applications" in the dock, the screen alone on the board', async () => {
      const { screen, shell } = await shareBesideBoard();
      layout.unsplit(screen?.id ?? '');
      expect(screenShare.current()).toBeDefined();

      dockButtonOf(shell, '.apps')?.events.emit('press');
      await flush();

      expect(layout.current().panes.map((pane) => pane.appId)).toEqual([launcherApp.id]);
      expect(screenShare.current()).toBeUndefined();
    });
  });
});
