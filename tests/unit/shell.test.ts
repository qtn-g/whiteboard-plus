import { Jadis } from '@jadis/core';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { launcherApp } from '../../src/apps/launcher/launcher.manifest';
import { registerApps } from '../../src/apps/registry';
import { screenApp } from '../../src/apps/screen/screen.manifest';
import { whiteboardApp } from '../../src/apps/whiteboard/whiteboard.manifest';
import { WbWhiteboardApp } from '../../src/apps/whiteboard/whiteboard-app';
import { covers } from '../../src/services/cover/cover.service';
import { inkTargets } from '../../src/services/ink-target/ink-target.service';
import { LAYOUT_RATIO } from '../../src/services/layout/layout.constants';
import { layout } from '../../src/services/layout/layout.service';
import { notifier } from '../../src/services/notifier/notifier.service';
import { screenShare } from '../../src/services/screen-share/screen-share.service';
import { WbShell } from '../../src/shell/shell';
import { fakeDevices, flush, sharing, stubMediaDevices, stubModalDialogs } from './support/fake-capture';
import { pointer } from './support/pointer';

import type { JlButton, JlIcon, JlSplitView } from '@syware/jlib';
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

const appOf = (pane: WbPane | undefined): Element | null | undefined =>
  pane?.shadowRoot?.querySelector('.app')?.firstElementChild;

/** A button of the share window's bar, in the screen app a pane shows. */
const screenButtonOf = (pane: WbPane | undefined, selector: string): JlButton | null | undefined =>
  appOf(pane)?.shadowRoot?.querySelector<JlButton>(selector);

const dockButtonOf = (shell: WbShell, selector: string): HTMLButtonElement | null | undefined =>
  shell.shadowRoot?.querySelector<WbDock>('wb-dock')?.shadowRoot?.querySelector<HTMLButtonElement>(selector);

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

  // jsdom has no popovers to show a toast in: each test reads the toasts it offers instead.
  beforeEach(() => {
    vi.spyOn(notifier, 'offer').mockImplementation(() => undefined);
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

  it('goes back to the apps from "Accueil", in its own pane; the apps have the settings in its place', async () => {
    layout.split();
    const shell = document.body.appendChild(new WbShell());
    await Jadis.settled();
    const [left, right] = layout.current().panes;
    layout.openApp(whiteboardApp.id, left?.id);
    layout.openApp(whiteboardApp.id, right?.id);
    const pane = paneById(shell, left?.id);
    const home = barButtonOf(pane, '.home');
    const isHidden = (selector: string): boolean =>
      pane?.shadowRoot?.querySelector<HTMLElement>(selector)?.hidden === true;
    expect([home?.textContent, home?.hint.get()]).toEqual(['Accueil', 'Revenir aux applications']);
    expect(home?.querySelector<JlIcon>('jl-icon')?.name.get()).toBe('house');
    expect([isHidden('.identity'), isHidden('wb-settings-menu')]).toEqual([false, true]);

    home?.events.emit('press');
    await flush();

    expect(layout.current().panes.map((each) => each.appId)).toEqual([launcherApp.id, whiteboardApp.id]);
    expect([isHidden('.identity'), isHidden('wb-settings-menu')]).toEqual([true, false]);
  });

  it('goes back to the apps with one pane too', async () => {
    layout.unsplit(layout.current().focusedPaneId);
    layout.openApp(whiteboardApp.id);
    const shell = document.body.appendChild(new WbShell());
    await Jadis.settled();
    const [pane] = panesOf(shell);

    barButtonOf(pane, '.home')?.events.emit('press');
    await flush();

    expect(layout.current().panes.map((each) => each.appId)).toEqual([launcherApp.id]);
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

  describe('the divider pulled past its limit', () => {
    const BOARD = DOMRect.fromRect({ height: 800, width: 1000, x: 0, y: 0 });

    type At = readonly [number, number];

    /** A finger's event as the browser sends it: from where it is, through the split view's shadow, out to the shell. */
    const fire = (target: Element, type: string, { at: [clientX, clientY], id }: { at: At; id: number }): void => {
      target.dispatchEvent(
        new PointerEvent(type, { bubbles: true, button: 0, clientX, clientY, composed: true, pointerId: id }),
      );
    };

    /**
     * Two panes on a board 1000 pixels wide, the left one at 70 %. jsdom has no pointer capture: the divider keeps
     * every finger that went down on it, as a browser does.
     */
    const renderSplit = async () => {
      layout.unsplit(layout.current().focusedPaneId);
      layout.openApp(launcherApp.id);
      layout.split(launcherApp.id);
      layout.setRatio(0.7);
      const shell = document.body.appendChild(new WbShell());
      await Jadis.settled();
      const split = shell.shadowRoot?.querySelector<JlSplitView>('jl-split-view');
      const base = split?.shadowRoot?.querySelector('.split');
      const divider = split?.shadowRoot?.querySelector('.divider');
      if (!(split && base && divider)) {
        throw new Error('no split view');
      }
      vi.spyOn(split, 'getBoundingClientRect').mockReturnValue(BOARD);
      vi.spyOn(base, 'getBoundingClientRect').mockReturnValue(BOARD);
      Object.assign(divider, {
        hasPointerCapture: () => true,
        releasePointerCapture: () => undefined,
        setPointerCapture: () => undefined,
      });
      const finger = {
        down: (at: At) => fire(divider, 'pointerdown', { at, id: 1 }),
        move: (...points: readonly At[]) => {
          points.forEach((at) => {
            fire(divider, 'pointermove', { at, id: 1 });
          });
        },
        up: (at: At) => fire(divider, 'pointerup', { at, id: 1 }),
      };
      return { finger, ratio: shell.shadowRoot?.querySelector<HTMLElement>('.ratio'), shell, split };
    };

    it('snaps to the right edge, says so, and closes the right pane once let go, the next split in the middle', async () => {
      const { finger, ratio, split } = await renderSplit();
      const [left] = layout.current().panes;

      finger.down([700, 400]);
      finger.move([900, 400], [960, 400]);
      expect(split.getAttribute('data-pull')).toBe('end');
      expect(split.hasAttribute('data-snapped')).toBe(true);
      expect(ratio?.textContent).toBe('Lâcher pour fermer');

      finger.up([960, 400]);
      await Jadis.settled();
      expect(layout.current().mode).toBe('single');
      expect(layout.current().panes.map((pane) => pane.id)).toEqual([left?.id]);
      expect(layout.current().ratio).toBe(LAYOUT_RATIO.default);
      expect(split.hasAttribute('data-pull')).toBe(false);
    });

    it('closes the left pane when pulled to the left edge', async () => {
      const { finger } = await renderSplit();
      const [, right] = layout.current().panes;

      finger.down([700, 400]);
      finger.move([100, 400], [40, 400]);
      finger.up([40, 400]);
      await Jadis.settled();
      expect(layout.current().panes.map((pane) => pane.id)).toEqual([right?.id]);
    });

    it('springs back and keeps both panes when let go before it snaps, its label under the divider', async () => {
      const { finger, shell, split } = await renderSplit();

      finger.down([700, 400]);
      finger.move([890, 400]);
      expect(split.getAttribute('data-pull')).toBe('end');
      expect(split.hasAttribute('data-snapped')).toBe(false);
      // Four points past the limit, at a resistance of 0.35: the divider, and its label, 1.4 points past 85 %.
      const frame = shell.shadowRoot?.querySelector<HTMLElement>('.shell');
      expect(Number.parseFloat(frame?.style.getPropertyValue('--drag-position') ?? '')).toBeCloseTo(86.4);

      finger.up([890, 400]);
      await Jadis.settled();
      expect(layout.current().mode).toBe('split');
      expect(split.style.getPropertyValue('--wb-pull')).toBe('');
    });

    it('is pulled by the finger on the divider only: another, drawing in a pane, closes nothing', async () => {
      const { finger, shell, split } = await renderSplit();
      const pane = panesOf(shell)[1];
      if (!pane) {
        throw new Error('no right pane');
      }

      finger.down([700, 400]);
      fire(pane, 'pointerdown', { at: [960, 400], id: 2 });
      fire(pane, 'pointermove', { at: [990, 400], id: 2 });
      expect(split.hasAttribute('data-pull')).toBe(false);
      fire(pane, 'pointerup', { at: [990, 400], id: 2 });
      expect(layout.current().mode).toBe('split');

      finger.up([700, 400]);
      await Jadis.settled();
      expect(layout.current().mode).toBe('split');
    });

    it('lets go of the pull when the divider loses its finger without a pointerup', async () => {
      const { finger, split } = await renderSplit();
      const divider = split.shadowRoot?.querySelector('.divider');

      finger.down([700, 400]);
      finger.move([960, 400]);
      expect(split.hasAttribute('data-snapped')).toBe(true);
      if (divider) {
        fire(divider, 'lostpointercapture', { at: [960, 400], id: 1 });
      }
      expect(split.hasAttribute('data-pull')).toBe(false);
      expect(layout.current().mode).toBe('split');
    });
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

  it('gives the dock the ink of the pane focused last that has some', async () => {
    layout.unsplit(layout.current().focusedPaneId);
    layout.openApp(whiteboardApp.id);
    layout.split(whiteboardApp.id);
    const [left, right] = layout.current().panes;
    layout.focus(left?.id ?? '');
    const shell = document.body.appendChild(new WbShell());
    await Jadis.settled();
    const rightBoard = appOf(paneById(shell, right?.id));
    if (!(rightBoard instanceof WbWhiteboardApp)) {
      throw new Error('No whiteboard on the right.');
    }
    const ink = vi.spyOn(rightBoard, 'runInk');

    layout.focus(right?.id ?? '');
    inkTargets.run('clear');
    expect(ink).toHaveBeenCalledOnce();

    layout.focus(left?.id ?? '');
    inkTargets.run('clear');
    expect(ink).toHaveBeenCalledOnce();
  });

  it('keeps the dock on the board when a pane with no ink is focused, and gives the board back once it goes', async () => {
    layout.unsplit(layout.current().focusedPaneId);
    layout.openApp(whiteboardApp.id);
    layout.split(launcherApp.id);
    const [left, right] = layout.current().panes;
    const shell = document.body.appendChild(new WbShell());
    await Jadis.settled();
    expect(layout.current().focusedPaneId).toBe(right?.id);
    expect(inkTargets.current().target).toEqual({
      canRedo: false,
      canUndo: false,
      frame: 'none',
      isEmpty: true,
      page: { background: 'dots', instruments: [] },
      save: 'empty',
      zoom: 1,
    });

    layout.openApp(screenApp.id, right?.id);
    await Jadis.settled();
    await screenShare.start();
    const screenPane = paneById(shell, right?.id);
    screenButtonOf(screenPane, '.draw')?.events.emit('press');
    expect(inkTargets.current().target?.frame).toBe('unavailable');

    layout.focus(left?.id ?? '');
    expect(inkTargets.current().target?.frame).toBe('none');
    layout.focus(right?.id ?? '');
    expect(inkTargets.current().target?.frame).toBe('unavailable');

    screenButtonOf(screenPane, '.draw')?.events.emit('press');
    expect(inkTargets.current().target?.frame).toBe('none');
  });

  it('gives the dock the ink over the screen while its window draws, with its frame', async () => {
    layout.unsplit(layout.current().focusedPaneId);
    layout.openApp(screenApp.id);
    const shell = document.body.appendChild(new WbShell());
    await Jadis.settled();
    await screenShare.start();
    const [pane] = panesOf(shell);
    expect(inkTargets.current().target).toBeUndefined();

    screenButtonOf(pane, '.draw')?.events.emit('press');
    expect(inkTargets.current().target?.frame).toBe('unavailable');

    screenButtonOf(pane, '.draw')?.events.emit('press');
    expect(inkTargets.current().target).toBeUndefined();
  });

  it('hides the pane header while the screen draws its own window, and shows it otherwise', async () => {
    layout.unsplit(layout.current().focusedPaneId);
    layout.openApp(whiteboardApp.id);
    layout.split(screenApp.id);
    const shell = document.body.appendChild(new WbShell());
    await Jadis.settled();
    const [boardPane, screenPane] = layout.current().panes.map((pane) => paneById(shell, pane.id));
    const headerOf = (pane: WbPane | undefined): HTMLElement | null | undefined =>
      pane?.shadowRoot?.querySelector<HTMLElement>('.header');
    expect([headerOf(boardPane)?.hidden, headerOf(screenPane)?.hidden]).toEqual([false, false]);

    await screenShare.start();

    expect([headerOf(boardPane)?.hidden, headerOf(screenPane)?.hidden]).toEqual([false, true]);
  });

  it('changes app at once from a drawn whiteboard, as it is kept, and asks before stopping a drawn share', async () => {
    const ask = vi.spyOn(notifier, 'confirm').mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    layout.unsplit(layout.current().focusedPaneId);
    layout.openApp(whiteboardApp.id);
    const shell = document.body.appendChild(new WbShell());
    await Jadis.settled();
    const [pane] = panesOf(shell);
    const openLauncher = async (): Promise<void> => {
      barButtonOf(pane, '.home')?.events.emit('press');
      await flush();
    };
    // The shared screen alone on the board draws its own bar, with no header: "Arrêter" closes it.
    const stopShare = async (): Promise<void> => {
      screenButtonOf(pane, '.stop')?.events.emit('press');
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

    draw(appOf(pane)?.shadowRoot?.querySelector('wb-ink-surface'));
    await openLauncher();
    expect(ask).not.toHaveBeenCalled();
    expect(layout.current().panes[0]?.appId).toBe(launcherApp.id);

    layout.openApp(screenApp.id);
    await Jadis.settled();
    await screenShare.start();
    screenButtonOf(pane, '.draw')?.events.emit('press');
    await Jadis.settled();
    const layer = appOf(pane)?.shadowRoot?.querySelector<WbInkLayer>('wb-ink-layer');
    draw(layer?.shadowRoot?.querySelector('wb-ink-surface'));

    await stopShare();
    expect(layout.current().panes[0]?.appId).toBe(screenApp.id);
    await stopShare();
    expect(ask).toHaveBeenCalledTimes(2);
    expect(ask.mock.calls.map(([question]) => question.heading)).toEqual([
      'Arrêter le partage ?',
      'Arrêter le partage ?',
    ]);
    expect(layout.current().panes[0]?.appId).toBe(launcherApp.id);
    expect(screenShare.current()).toBeUndefined();
  });

  it('says the share stopped once its window closed, and offers to share again from the toast', async () => {
    const offer = vi.mocked(notifier.offer);
    const { board, shell } = await shareBesideBoard();

    layout.unsplit(board?.id ?? '');
    await flush();

    expect(offer).toHaveBeenCalledOnce();
    const [toast] = offer.mock.calls[0] ?? [];
    expect([toast?.heading, toast?.text, toast?.actionLabel]).toEqual([
      'Partage arrêté',
      'La fenêtre de ce Mac n’est plus capturée.',
      'Partager à nouveau',
    ]);

    toast?.onAction();
    await flush();

    expect(screenShare.current()).toBeDefined();
    expect(layout.current().panes.map((pane) => pane.appId)).toContain(screenApp.id);
    shell.remove();
  });

  it('says nothing when the browser ended the share', async () => {
    const offer = vi.mocked(notifier.offer);
    await shareBesideBoard();

    screenShare.stop();
    await flush();

    expect(offer).not.toHaveBeenCalled();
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

      dockButtonOf(shell, '.unsplit')?.click();
      await flush();

      expect(layout.current().panes.map((pane) => pane.appId)).toEqual([whiteboardApp.id]);
      expect(screenShare.current()).toBeUndefined();
    });

    it("with the screen pane's way home", async () => {
      const { screen, shell } = await shareBesideBoard();

      barButtonOf(paneById(shell, screen?.id), '.home')?.events.emit('press');
      await flush();

      expect(layout.current().panes[1]?.appId).toBe(launcherApp.id);
      expect(screenShare.current()).toBeUndefined();
    });

    it('with "Arrêter", the screen alone on the board', async () => {
      const { screen, shell } = await shareBesideBoard();
      layout.unsplit(screen?.id ?? '');
      expect(screenShare.current()).toBeDefined();

      screenButtonOf(paneById(shell, screen?.id), '.stop')?.events.emit('press');
      await flush();

      expect(layout.current().panes.map((pane) => pane.appId)).toEqual([launcherApp.id]);
      expect(screenShare.current()).toBeUndefined();
    });
  });

  it('covers the focused pane’s content under its header, until "Rideau" again or another app', async () => {
    layout.unsplit(layout.current().focusedPaneId);
    layout.openApp(whiteboardApp.id);
    const shell = document.body.appendChild(new WbShell());
    await Jadis.settled();
    const [pane] = panesOf(shell);
    const coverOf = (): HTMLElement | null | undefined => pane?.shadowRoot?.querySelector('wb-pane-cover');
    const rideau = (): void => {
      shell.shadowRoot
        ?.querySelector<WbDock>('wb-dock')
        ?.shadowRoot?.querySelector<HTMLButtonElement>('.cover')
        ?.click();
    };
    expect(coverOf()?.hidden).toBe(true);

    rideau();
    expect(coverOf()?.hidden).toBe(false);
    rideau();
    expect(coverOf()?.hidden).toBe(true);

    rideau();
    layout.openApp(screenApp.id);
    expect(coverOf()?.hidden).toBe(true);
    expect(covers.isCovered(layout.current().focusedPaneId)).toBe(false);
  });
});
