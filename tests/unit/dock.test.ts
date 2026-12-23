import { Jadis } from '@jadis/core';
import { JlPopover } from '@syware/jlib';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { launcherApp } from '../../src/apps/launcher/launcher.manifest';
import { registerApps } from '../../src/apps/registry';
import { screenApp } from '../../src/apps/screen/screen.manifest';
import { whiteboardApp } from '../../src/apps/whiteboard/whiteboard.manifest';
import { i18n } from '../../src/i18n/i18n';
import { DEFAULT_INK_SETTINGS, INK_WIDTH_ORDER, INK_ZOOM } from '../../src/ink/ink.constants';
import { covers } from '../../src/services/cover/cover.service';
import { inkGuard } from '../../src/services/ink-guard/ink-guard.service';
import { inkTargets } from '../../src/services/ink-target/ink-target.service';
import { layout } from '../../src/services/layout/layout.service';
import { screenShare } from '../../src/services/screen-share/screen-share.service';
import { LAUNCHER_APP_ID } from '../../src/shared.constants';
import { WbDock } from '../../src/shell/dock';
import { DOCK_WIDTH_LINE } from '../../src/shell/shell.constants';
import { fakeDevices, flush, sharing, stubMediaDevices, stubModalDialogs } from './support/fake-capture';

import type { JlButton, JlIcon } from '@syware/jlib';
import type { BoardBackground } from '../../src/shared.constants';
import type { InkColor, InkSettings } from '../../src/types/ink.types';
import type { InkCommand, InkPageState, InkTarget, InkTargetState } from '../../src/types/ink-target.types';

const WHITEBOARD = 'whiteboard';

const SCREEN = 'screen';

const find = <T extends Element>(dock: WbDock, selector: string): T | null | undefined =>
  dock.shadowRoot?.querySelector<T>(selector);

const buttonOf = (dock: WbDock, selector: string): JlButton | null | undefined => find<JlButton>(dock, selector);

/** A toggle or a slotted name, by what a screen reader hears. */
const toggleNamed = (dock: WbDock, name: string): HTMLButtonElement | null | undefined =>
  find<HTMLButtonElement>(dock, `button[aria-label="${name}"]`);

const nameOf = (button: JlButton | null | undefined): string | null | undefined =>
  button?.querySelector('.name')?.textContent;

const press = (button: JlButton | null | undefined): void => {
  button?.events.emit('press');
};

const renderDock = async (): Promise<WbDock> => {
  const dock = document.body.appendChild(new WbDock());
  await Jadis.settled();
  return dock;
};

/** Ink as the focused pane gives it: what the dock asked of it is kept. */
const fakeInk = (state: Partial<InkTargetState> = {}) => {
  const commands: InkCommand[] = [];
  const chosen: InkSettings[] = [];
  const backgrounds: BoardBackground[] = [];
  const recolored: InkColor[] = [];
  const target: InkTarget = {
    inkState: () => ({ canRedo: false, canUndo: false, frame: 'none', isEmpty: true, zoom: undefined, ...state }),
    recolorInk: (color) => recolored.push(color),
    releaseInk: () => undefined,
    runInk: (command) => commands.push(command),
    useBackground: (background) => backgrounds.push(background),
    useInkSettings: (each) => chosen.push(each),
  };
  return { backgrounds, chosen, commands, recolored, target };
};

// The dock follows the app's one layout service and its one ink target: each test starts from one pane, no ink.
describe('wb-dock', () => {
  let attachment = new AbortController();

  beforeAll(() => {
    registerApps([launcherApp, whiteboardApp, screenApp]);
    stubModalDialogs();
    stubMediaDevices(fakeDevices(sharing));
  });

  beforeEach(() => {
    layout.unsplit(layout.current().focusedPaneId);
    layout.openApp(LAUNCHER_APP_ID);
    attachment = new AbortController();
  });

  afterEach(async () => {
    attachment.abort();
    inkTargets.choose(DEFAULT_INK_SETTINGS);
    vi.restoreAllMocks();
    screenShare.stop();
    document.body.replaceChildren();
    await i18n.setLocale('fr');
  });

  it('is one toolbar, named, its icon buttons named too', async () => {
    inkTargets.attach(fakeInk().target, { signal: attachment.signal });
    const dock = await renderDock();

    expect(find(dock, '[role="toolbar"]')?.getAttribute('aria-label')).toBe('Actions');
    expect(['.undo', '.redo', '.clear', '.swap'].map((selector) => nameOf(buttonOf(dock, selector)))).toEqual([
      'Annuler',
      'Rétablir',
      'Tout effacer',
      'Inverser les panneaux',
    ]);
    expect(buttonOf(dock, '.undo')?.hint.get()).toBe('Annuler');
  });

  it('splits from one pane, then offers swap and full screen in place of split', async () => {
    layout.openApp(WHITEBOARD);
    const dock = await renderDock();
    expect(['.split', '.swap', '.unsplit'].map((selector) => buttonOf(dock, selector)?.hidden)).toEqual([
      false,
      true,
      true,
    ]);

    press(buttonOf(dock, '.split'));

    expect(layout.current().mode).toBe('split');
    expect(['.split', '.swap', '.unsplit'].map((selector) => buttonOf(dock, selector)?.hidden)).toEqual([
      true,
      false,
      false,
    ]);
    expect(nameOf(buttonOf(dock, '.unsplit'))).toBe('Plein écran');
  });

  it('keeps the focused pane when back to full screen', async () => {
    layout.split();
    const [left] = layout.current().panes;
    layout.focus(left?.id ?? '');
    const dock = await renderDock();

    press(buttonOf(dock, '.unsplit'));
    await flush();

    expect(layout.current().mode).toBe('single');
    expect(layout.current().panes.map((pane) => pane.id)).toEqual([left?.id]);
  });

  it('swaps the panes', async () => {
    layout.split();
    const ids = layout.current().panes.map((pane) => pane.id);
    const dock = await renderDock();

    press(buttonOf(dock, '.swap'));

    expect(layout.current().panes.map((pane) => pane.id)).toEqual(ids.toReversed());
  });

  it('has no button that lists the apps: "Accueil" leads to them', async () => {
    layout.openApp(WHITEBOARD);
    const dock = await renderDock();

    expect(dock.shadowRoot?.querySelector('.apps')).toBeNull();
  });

  it('shares the screen at once after a first share, and shows it on the left beside the app in use', async () => {
    // The tip shows before the app's first capture only: the share dialog's tests cover it.
    await screenShare.start();
    screenShare.stop();
    layout.openApp(WHITEBOARD);
    const dock = await renderDock();

    press(buttonOf(dock, '.share'));
    await flush();

    const state = layout.current();
    expect(screenShare.current()).toBeDefined();
    expect(state.panes.map((pane) => pane.appId)).toEqual([SCREEN, WHITEBOARD]);
    expect(state.focusedPaneId).toBe(state.panes[0]?.id);
  });

  it('shows the screen in the launcher pane after a split, keeping the app in use', async () => {
    await screenShare.start();
    screenShare.stop();
    layout.openApp(WHITEBOARD);
    layout.split();
    const dock = await renderDock();

    press(buttonOf(dock, '.share'));
    await flush();

    expect(layout.current().panes.map((pane) => pane.appId)).toEqual([WHITEBOARD, SCREEN]);
  });

  it('offers "share" only while nothing is shared, and says nothing else of the share', async () => {
    const dock = await renderDock();
    expect(buttonOf(dock, '.share')?.hidden).toBe(false);

    await screenShare.start();

    expect(buttonOf(dock, '.share')?.hidden).toBe(true);
    expect(find(dock, '.stop-share')).toBeNull();
    screenShare.stop();
    expect(buttonOf(dock, '.share')?.hidden).toBe(false);
  });

  it('says it draws on the screen, with freeze and save, its layout buttons showing their icon alone', async () => {
    layout.split();
    const board = new AbortController();
    inkTargets.attach(fakeInk().target, { signal: board.signal });
    const dock = await renderDock();
    const isOnScreen = (): unknown[] => [
      find<HTMLElement>(dock, '.frame')?.hidden,
      find(dock, '.dock')?.classList.contains('on-screen'),
    ];
    expect(isOnScreen()).toEqual([true, false]);

    inkTargets.attach(fakeInk({ frame: 'live' }).target, { signal: attachment.signal });

    expect(isOnScreen()).toEqual([false, true]);
    expect(find(dock, '.frame')?.parentElement?.classList.contains('ink-zone')).toBe(true);
    expect(nameOf(buttonOf(dock, '.unsplit'))).toBe('Plein écran');
    expect(buttonOf(dock, '.unsplit')?.hint.get()).toBe('Plein écran');

    attachment.abort();

    expect(isOnScreen()).toEqual([true, false]);
    board.abort();
  });

  it('asks before the screen replaces a pane with ink, and shares nothing when the teacher keeps it', async () => {
    const ask = vi.spyOn(inkGuard, 'askBefore').mockResolvedValue(false);
    await screenShare.start();
    screenShare.stop();
    layout.openApp(WHITEBOARD);
    layout.split(WHITEBOARD);
    const [drawn] = layout.current().panes;
    const tracking = new AbortController();
    inkGuard.track({ hasInk: () => true, lossQuestion: () => undefined, paneId: () => drawn?.id }, tracking.signal);
    layout.focus(layout.current().panes[1]?.id ?? '');
    const dock = await renderDock();

    press(buttonOf(dock, '.share'));
    await flush();

    expect(ask).toHaveBeenCalledOnce();
    expect(screenShare.current()).toBeUndefined();
    expect(layout.current().panes.map((pane) => pane.appId)).toEqual([WHITEBOARD, WHITEBOARD]);
    tracking.abort();
  });

  it('asks before full screen drops a pane with ink, and goes once the teacher agrees', async () => {
    const ask = vi.spyOn(inkGuard, 'askBefore').mockResolvedValue(true);
    layout.openApp(WHITEBOARD);
    layout.split(SCREEN);
    const [drawn] = layout.current().panes;
    const tracking = new AbortController();
    inkGuard.track({ hasInk: () => true, lossQuestion: () => undefined, paneId: () => drawn?.id }, tracking.signal);
    const dock = await renderDock();

    press(buttonOf(dock, '.unsplit'));
    await flush();

    expect(ask).toHaveBeenCalledOnce();
    expect(layout.current().panes.map((pane) => pane.appId)).toEqual([SCREEN]);
    tracking.abort();
  });

  it('goes home to the apps in the focused pane; on the apps already, it can do nothing', async () => {
    const dock = await renderDock();
    expect(buttonOf(dock, '.home')?.disabled.get()).toBe(true);
    expect(nameOf(buttonOf(dock, '.home'))).toBe('Accueil');

    layout.openApp(WHITEBOARD);
    expect(buttonOf(dock, '.home')?.disabled.get()).toBe(false);
    press(buttonOf(dock, '.home'));
    await flush();

    expect(layout.current().panes.map((pane) => pane.appId)).toEqual([LAUNCHER_APP_ID]);
  });

  it('shows no ink zone while no pane has ink', async () => {
    const dock = await renderDock();
    expect(find<HTMLElement>(dock, '.ink-zone')?.hidden).toBe(true);

    inkTargets.attach(fakeInk().target, { signal: attachment.signal });
    expect(find<HTMLElement>(dock, '.ink-zone')?.hidden).toBe(false);

    attachment.abort();
    expect(find<HTMLElement>(dock, '.ink-zone')?.hidden).toBe(true);
  });

  it('names its ink zone by the app it draws in, and by the side of its pane once split', async () => {
    layout.openApp(whiteboardApp.id);
    const [board] = layout.current().panes;
    inkTargets.attach(fakeInk().target, { paneId: board?.id, signal: attachment.signal });
    const dock = await renderDock();
    const chip = (): HTMLElement | null | undefined => find<HTMLElement>(dock, '.context-chip');
    const sideIcon = (): HTMLElement | null | undefined => find<HTMLElement>(dock, '.context-chip .side-icon');

    expect(chip()?.hidden).toBe(false);
    expect(find(dock, '.context-chip .name')?.textContent).toBe('Tableau blanc');
    expect(sideIcon()?.hidden).toBe(true);
    expect(chip()?.title).toBe('Tableau blanc');

    // A tap on the other pane, with no ink, leaves the dock on the board: the chip says which side it draws on.
    layout.split(launcherApp.id);
    await Jadis.settled();
    expect(find(dock, '.context-chip .name')?.textContent).toBe('Tableau blanc');
    expect(sideIcon()?.hidden).toBe(false);
    expect(layout.current().focusedPaneId).not.toBe(board?.id);
    expect(find(dock, '.context-chip .side')?.textContent).toBe('panneau de gauche');
    expect(chip()?.title).toBe('Les outils dessinent dans : Tableau blanc, panneau de gauche');

    layout.swap();
    await Jadis.settled();
    expect(find(dock, '.context-chip .side')?.textContent).toBe('panneau de droite');
  });

  it('offers the pen first, black and medium, each toggle saying whether it is pressed', async () => {
    inkTargets.attach(fakeInk().target, { signal: attachment.signal });
    const dock = await renderDock();

    expect(
      ['Stylo', 'Surligneur', 'Gomme', 'Noir', 'Bleu', 'Moyen', 'Fin'].map((name) =>
        toggleNamed(dock, name)?.getAttribute('aria-pressed'),
      ),
    ).toEqual(['true', 'false', 'false', 'true', 'false', 'true', 'false']);
    expect(find(dock, '.swatch')?.parentElement?.getAttribute('aria-label')).toBe('Couleur');
  });

  it('offers four tools in order, the last "Sélection", each named, pressed once chosen, the black under it', async () => {
    inkTargets.attach(fakeInk().target, { signal: attachment.signal });
    const dock = await renderDock();
    const tools = (): HTMLButtonElement[] => [...(dock.shadowRoot?.querySelectorAll<HTMLButtonElement>('.tool') ?? [])];
    expect(tools().map((tool) => tool.getAttribute('aria-label'))).toEqual([
      'Stylo',
      'Surligneur',
      'Gomme',
      'Sélection',
    ]);

    toggleNamed(dock, 'Sélection')?.click();

    expect(tools().map((tool) => tool.getAttribute('aria-pressed'))).toEqual(['false', 'false', 'false', 'true']);
    expect(find<HTMLElement>(dock, '.tools')?.style.getPropertyValue('--tool-index')).toBe('3');
  });

  it('chooses a colour with one tap, for the ink of the focused pane', async () => {
    const ink = fakeInk();
    inkTargets.attach(ink.target, { signal: attachment.signal });
    const dock = await renderDock();

    toggleNamed(dock, 'Rouge')?.click();

    expect(ink.chosen.at(-1)).toEqual({
      color: 'red',
      eraser: 'part',
      highlight: 'yellow',
      tool: 'pen',
      width: 'medium',
    });
    expect(toggleNamed(dock, 'Rouge')?.getAttribute('aria-pressed')).toBe('true');
    expect(toggleNamed(dock, 'Noir')?.getAttribute('aria-pressed')).toBe('false');
  });

  it('shows the colour and the width chosen on their menus, and closes a menu once one is chosen in it', async () => {
    const ink = fakeInk();
    inkTargets.attach(ink.target, { signal: attachment.signal });
    const dock = await renderDock();
    const colorMenu = find<JlPopover>(dock, '.color-picker');
    const widthMenu = find<JlPopover>(dock, '.width-picker');
    const hideColors = vi.spyOn(colorMenu ?? new JlPopover(), 'hide');
    const hideWidths = vi.spyOn(widthMenu ?? new JlPopover(), 'hide');
    expect(colorMenu?.heading.get()).toBe('Couleur');
    expect(widthMenu?.heading.get()).toBe('Épaisseur');
    expect(find(dock, '.color-trigger')?.getAttribute('aria-label')).toBe('Couleur : Noir');

    toggleNamed(dock, 'Vert')?.click();
    toggleNamed(dock, 'Épais')?.click();

    expect(ink.chosen.at(-1)).toEqual({
      color: 'green',
      eraser: 'part',
      highlight: 'yellow',
      tool: 'pen',
      width: 'thick',
    });
    expect(find(dock, '.color-trigger')?.getAttribute('aria-label')).toBe('Couleur : Vert');
    expect(find(dock, '.width-trigger')?.getAttribute('aria-label')).toBe('Épaisseur : Épais');
    expect([hideColors, hideWidths].map((hide) => hide.mock.calls.length)).toEqual([1, 1]);
  });

  it('shows the colour chosen alone, the others in its menu', async () => {
    inkTargets.attach(fakeInk().target, { signal: attachment.signal });
    const dock = await renderDock();

    toggleNamed(dock, 'Rouge')?.click();

    expect(dock.shadowRoot?.querySelectorAll('.colors > .swatch')).toHaveLength(0);
  });

  it('shows each width as a line as thick as it draws, the one chosen on its menu', async () => {
    inkTargets.attach(fakeInk().target, { signal: attachment.signal });
    const dock = await renderDock();
    const thickness = (selector: string): string | undefined =>
      find<HTMLElement>(dock, selector)?.style.getPropertyValue('--line');
    expect(dock.shadowRoot?.querySelectorAll('.width .line')).toHaveLength(INK_WIDTH_ORDER.length);
    expect(thickness('.width-trigger')).toBe(`${DOCK_WIDTH_LINE.medium}px`);

    toggleNamed(dock, 'Épais')?.click();

    expect(thickness('.width-trigger')).toBe(`${DOCK_WIDTH_LINE.thick}px`);
  });

  it("greys the colour for the eraser, in its place, its menu in the width's; the pen gives back the width", async () => {
    inkTargets.attach(fakeInk().target, { signal: attachment.signal });
    const dock = await renderDock();
    const shown = (): unknown[] =>
      ['.colors', '.width-picker', '.eraser-picker'].map((selector) => find<HTMLElement>(dock, selector)?.hidden);
    const trigger = (selector: string): HTMLButtonElement | null | undefined => find<HTMLButtonElement>(dock, selector);
    toggleNamed(dock, 'Épais')?.click();

    toggleNamed(dock, 'Gomme')?.click();

    expect(toggleNamed(dock, 'Gomme')?.getAttribute('aria-pressed')).toBe('true');
    expect(shown()).toEqual([false, true, false]);
    expect(trigger('.color-trigger')?.disabled).toBe(true);
    expect(trigger('.eraser-trigger')?.disabled).toBe(false);
    expect(trigger('.eraser-trigger')?.getAttribute('aria-label')).toBe('Gomme : Par endroits');
    expect(trigger('.eraser-trigger')?.title).toBe('Gomme : Par endroits');

    toggleNamed(dock, 'Stylo')?.click();
    expect(shown()).toEqual([false, false, true]);
    expect(trigger('.color-trigger')?.disabled).toBe(false);
    expect(trigger('.width-trigger')?.getAttribute('aria-label')).toBe('Épaisseur : Épais');
  });

  it('keeps the colour on with "Sélection", and greys the width in its place: nothing in the dock moves', async () => {
    inkTargets.attach(fakeInk().target, { signal: attachment.signal });
    const dock = await renderDock();
    const shown = (): unknown[] =>
      ['.colors', '.width-picker', '.eraser-picker'].map((selector) => find<HTMLElement>(dock, selector)?.hidden);
    const trigger = (selector: string): HTMLButtonElement | null | undefined => find<HTMLButtonElement>(dock, selector);

    toggleNamed(dock, 'Sélection')?.click();

    expect(shown()).toEqual([false, false, true]);
    expect(trigger('.color-trigger')?.disabled).toBe(false);
    expect(trigger('.width-trigger')?.disabled).toBe(true);
    toggleNamed(dock, 'Stylo')?.click();
    expect(trigger('.width-trigger')?.disabled).toBe(false);
  });

  it('recolours what the ink selected with each colour tapped, the one chosen already included', async () => {
    const ink = fakeInk();
    inkTargets.attach(ink.target, { signal: attachment.signal });
    const dock = await renderDock();
    toggleNamed(dock, 'Sélection')?.click();

    toggleNamed(dock, 'Noir')?.click();
    toggleNamed(dock, 'Rouge')?.click();

    expect(ink.recolored).toEqual(['black', 'red']);
    expect(ink.chosen.at(-1)).toEqual({
      color: 'red',
      eraser: 'part',
      highlight: 'yellow',
      tool: 'select',
      width: 'medium',
    });
    expect(find(dock, '.color-trigger')?.getAttribute('aria-label')).toBe('Couleur : Rouge');
  });

  it('names "Sélection" in German', async () => {
    inkTargets.attach(fakeInk().target, { signal: attachment.signal });
    const dock = await renderDock();

    await i18n.setLocale('de');

    expect(dock.shadowRoot?.querySelectorAll('.tool')[3]?.getAttribute('aria-label')).toBe('Auswahl');
  });

  it('offers the eraser\'s two ways in its menu, headed "Gomme", and chooses one with one tap', async () => {
    const ink = fakeInk();
    inkTargets.attach(ink.target, { signal: attachment.signal });
    const dock = await renderDock();
    const menu = find<JlPopover>(dock, '.eraser-picker');
    const hide = vi.spyOn(menu ?? new JlPopover(), 'hide');
    const choices = (): HTMLButtonElement[] => [
      ...(dock.shadowRoot?.querySelectorAll<HTMLButtonElement>('.eraser-choices button') ?? []),
    ];
    toggleNamed(dock, 'Épais')?.click();
    toggleNamed(dock, 'Gomme')?.click();
    expect(menu?.heading.get()).toBe('Gomme');
    expect(find(dock, '.eraser-choices')?.getAttribute('aria-label')).toBe('Gomme');
    expect(
      choices().map((choice) => [
        choice.querySelector('.name')?.textContent,
        choice.getAttribute('aria-pressed'),
        choice.querySelector('.eraser-mark') !== null,
      ]),
    ).toEqual([
      ['Par endroits', 'true', true],
      ['Trait entier', 'false', true],
    ]);

    choices()[1]?.click();

    expect(ink.chosen.at(-1)).toEqual({
      color: 'black',
      eraser: 'stroke',
      highlight: 'yellow',
      tool: 'eraser',
      width: 'thick',
    });
    expect(choices().map((choice) => choice.getAttribute('aria-pressed'))).toEqual(['false', 'true']);
    expect(hide).toHaveBeenCalledOnce();
    expect(find(dock, '.eraser-trigger')?.getAttribute('aria-label')).toBe('Gomme : Trait entier');
    toggleNamed(dock, 'Stylo')?.click();
    expect(find(dock, '.width-trigger')?.getAttribute('aria-label')).toBe('Épaisseur : Épais');
  });

  it("names the eraser's ways in German", async () => {
    inkTargets.attach(fakeInk().target, { signal: attachment.signal });
    const dock = await renderDock();
    toggleNamed(dock, 'Gomme')?.click();

    await i18n.setLocale('de');

    expect(find(dock, '.eraser-trigger')?.getAttribute('aria-label')).toBe('Radierer: Stellenweise');
    expect(find<JlPopover>(dock, '.eraser-picker')?.heading.get()).toBe('Radierer');
    expect(
      [...(dock.shadowRoot?.querySelectorAll('.eraser-choices .name') ?? [])].map((name) => name.textContent),
    ).toEqual(['Stellenweise', 'Ganzer Strich']);
  });

  it('moves the focus along its buttons with the arrows, past those hidden or that can do nothing now', async () => {
    layout.openApp(WHITEBOARD);
    inkTargets.attach(fakeInk().target, { signal: attachment.signal });
    const dock = await renderDock();
    const focused = (): Element | null | undefined => dock.shadowRoot?.activeElement;
    const key = (name: string): void => {
      focused()?.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, composed: true, key: name }));
    };
    toggleNamed(dock, 'Gomme')?.click();
    toggleNamed(dock, 'Gomme')?.focus();

    // "Sélection" comes after the eraser. The eraser greys the colour and shows its own menu in the width's place;
    // nothing is drawn, so undo, redo and clear can do nothing.
    key('ArrowRight');
    expect(focused()).toBe(toggleNamed(dock, 'Sélection'));
    key('ArrowRight');
    expect(focused()).toBe(find(dock, '.eraser-trigger'));
    key('ArrowRight');
    expect(focused()).toBe(find(dock, '.cover'));
    key('ArrowRight');
    expect(focused()).toBe(buttonOf(dock, '.share'));
    key('ArrowLeft');
    key('ArrowLeft');
    key('ArrowLeft');
    key('ArrowLeft');
    expect(focused()).toBe(toggleNamed(dock, 'Gomme'));
    key('End');
    expect(focused()).toBe(buttonOf(dock, '.home'));
    key('ArrowRight');
    expect(focused()).toBe(toggleNamed(dock, 'Stylo'));
  });

  it('reaches "Géométrie" with the arrows, and never a choice of its closed menu', async () => {
    const page = { background: 'dots', instruments: [] } as const;
    inkTargets.attach(fakeInk({ page, save: 'ready' }).target, { signal: attachment.signal });
    const dock = await renderDock();
    const geometry = find<HTMLButtonElement>(dock, '.geometry');
    const press = (key: string): void => {
      dock.shadowRoot?.activeElement?.dispatchEvent(
        new KeyboardEvent('keydown', { bubbles: true, composed: true, key }),
      );
    };

    geometry?.focus();
    press('ArrowRight');

    expect(dock.shadowRoot?.activeElement).toBe(buttonOf(dock, '.save'));
    press('ArrowLeft');
    expect(dock.shadowRoot?.activeElement).toBe(geometry);
  });

  it('moves the focus to "Sélection" and the colour with the arrows, past the width it greys', async () => {
    layout.openApp(WHITEBOARD);
    inkTargets.attach(fakeInk().target, { signal: attachment.signal });
    const dock = await renderDock();
    const focused = (): Element | null | undefined => dock.shadowRoot?.activeElement;
    const key = (name: string): void => {
      focused()?.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, composed: true, key: name }));
    };
    toggleNamed(dock, 'Gomme')?.focus();

    key('ArrowRight');
    expect(focused()).toBe(toggleNamed(dock, 'Sélection'));
    toggleNamed(dock, 'Sélection')?.click();
    key('ArrowRight');
    expect(focused()).toBe(find(dock, '.color-trigger'));
    key('ArrowRight');
    expect(focused()).toBe(find(dock, '.cover'));
  });

  it('undoes, redoes and clears the focused ink, as far as its history allows', async () => {
    const ink = fakeInk({ canUndo: true, isEmpty: false });
    inkTargets.attach(ink.target, { signal: attachment.signal });
    const dock = await renderDock();
    expect(['.undo', '.redo', '.clear'].map((selector) => buttonOf(dock, selector)?.disabled.get())).toEqual([
      false,
      true,
      false,
    ]);

    press(buttonOf(dock, '.undo'));
    press(buttonOf(dock, '.clear'));

    expect(ink.commands).toEqual(['undo', 'clear']);
  });

  it("shows the whiteboard's zoom, steps it, and goes back to 100 % from it; the screen's ink has none", async () => {
    const unzoomed = fakeInk();
    inkTargets.attach(unzoomed.target, { signal: attachment.signal });
    const dock = await renderDock();
    expect(find<HTMLElement>(dock, '.zoom')?.hidden).toBe(true);

    const board = fakeInk({ zoom: 1.5 });
    inkTargets.attach(board.target, { signal: attachment.signal });
    press(buttonOf(dock, '.zoom-out'));
    press(buttonOf(dock, '.zoom-level'));
    press(buttonOf(dock, '.zoom-in'));

    expect(find<HTMLElement>(dock, '.zoom')?.hidden).toBe(false);
    expect(find(dock, '.zoom-level .level')?.textContent).toMatch(/^150\s%$/u);
    expect(buttonOf(dock, '.zoom-level')?.hint.get()).toBe('Revenir à 100 % et au début du tableau');
    expect(board.commands).toEqual(['zoomOut', 'zoomReset', 'zoomIn']);
  });

  it('cannot zoom further than its ends', async () => {
    inkTargets.attach(fakeInk({ zoom: INK_ZOOM.max }).target, { signal: attachment.signal });
    const dock = await renderDock();
    expect([buttonOf(dock, '.zoom-out')?.disabled.get(), buttonOf(dock, '.zoom-in')?.disabled.get()]).toEqual([
      false,
      true,
    ]);

    inkTargets.attach(fakeInk({ zoom: INK_ZOOM.min }).target, { signal: attachment.signal });

    expect([buttonOf(dock, '.zoom-out')?.disabled.get(), buttonOf(dock, '.zoom-in')?.disabled.get()]).toEqual([
      true,
      false,
    ]);
  });

  it('shows freeze and save only with a frame, and "resume" once frozen', async () => {
    const frameless = fakeInk();
    inkTargets.attach(frameless.target, { signal: attachment.signal });
    const dock = await renderDock();
    expect(find<HTMLElement>(dock, '.frame')?.hidden).toBe(true);

    const waiting = new AbortController();
    inkTargets.attach(fakeInk({ frame: 'unavailable' }).target, { signal: waiting.signal });
    expect(find<HTMLElement>(dock, '.frame')?.hidden).toBe(false);
    expect([buttonOf(dock, '.freeze')?.disabled.get(), buttonOf(dock, '.save')?.disabled.get()]).toEqual([true, true]);

    const frozen = fakeInk({ frame: 'frozen' });
    inkTargets.attach(frozen.target, { signal: attachment.signal });
    expect(nameOf(buttonOf(dock, '.freeze'))).toBe('Reprendre');
    press(buttonOf(dock, '.freeze'));
    press(buttonOf(dock, '.save'));
    expect(frozen.commands).toEqual(['unfreeze', 'save']);
    waiting.abort();
  });

  it('shows save alone, with nothing to freeze, for ink that saves its page', async () => {
    const worksheet = fakeInk({ save: 'ready' });
    inkTargets.attach(worksheet.target, { signal: attachment.signal });
    const dock = await renderDock();

    expect(find<HTMLElement>(dock, '.frame')?.hidden).toBe(false);
    expect(buttonOf(dock, '.freeze')?.hidden).toBe(true);
    expect(buttonOf(dock, '.save')?.disabled.get()).toBe(false);
    press(buttonOf(dock, '.save'));
    expect(worksheet.commands).toEqual(['save']);
  });

  it('shows "Enregistrer" after "Géométrie" on a whiteboard, with no "Figer", greyed while the board is empty', async () => {
    const page = { background: 'dots', instruments: [] } as const;
    const empty = new AbortController();
    inkTargets.attach(fakeInk({ page, save: 'empty' }).target, { signal: empty.signal });
    const dock = await renderDock();
    const save = buttonOf(dock, '.save');
    const geometry = find(dock, '.geometry');

    expect(find<HTMLElement>(dock, '.frame')?.hidden).toBe(false);
    expect(buttonOf(dock, '.freeze')?.hidden).toBe(true);
    expect(nameOf(save)).toBe('Enregistrer');
    expect(save && geometry?.compareDocumentPosition(save)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(save?.disabled.get()).toBe(true);

    const drawn = fakeInk({ isEmpty: false, page, save: 'ready' });
    inkTargets.attach(drawn.target, { signal: attachment.signal });
    expect(save?.disabled.get()).toBe(false);
    press(save);
    expect(drawn.commands).toEqual(['save']);
    empty.abort();
  });

  it('offers the page’s background only for ink that has a page, its name beside its icon', async () => {
    inkTargets.attach(fakeInk().target, { signal: attachment.signal });
    const dock = await renderDock();
    expect(find<HTMLElement>(dock, '.page')?.hidden).toBe(true);

    inkTargets.attach(fakeInk({ page: { background: 'dots', instruments: [] } }).target, {
      signal: attachment.signal,
    });

    expect(find<HTMLElement>(dock, '.page')?.hidden).toBe(false);
    expect(find(dock, '.background-trigger .name')?.textContent).toBe('Fond');
  });

  it('lists the seven backgrounds by name, rings the one chosen, and chooses another with one tap', async () => {
    const ink = fakeInk({ page: { background: 'writing', instruments: [] } });
    inkTargets.attach(ink.target, { signal: attachment.signal });
    const dock = await renderDock();
    const menu = find<JlPopover>(dock, '.background-picker');
    const hide = vi.spyOn(menu ?? new JlPopover(), 'hide');
    const choices = [...(dock.shadowRoot?.querySelectorAll<HTMLButtonElement>('.background') ?? [])];

    expect(menu?.heading.get()).toBe('Fond de page');
    expect(choices.map((choice) => choice.textContent)).toEqual([
      'Blanc',
      'Points',
      'Lignes 1P–2P',
      'Lignes',
      'Carreaux 5 mm',
      'Carreaux 1 cm',
      'Portée',
    ]);
    expect(choices.map((choice) => choice.getAttribute('aria-pressed'))).toEqual([
      'false',
      'false',
      'true',
      'false',
      'false',
      'false',
      'false',
    ]);

    choices[5]?.click();

    expect(ink.backgrounds).toEqual(['squares']);
    expect(hide).toHaveBeenCalledTimes(1);
  });

  it('names the backgrounds in German', async () => {
    inkTargets.attach(fakeInk({ page: { background: 'dots', instruments: [] } }).target, {
      signal: attachment.signal,
    });
    const dock = await renderDock();

    await i18n.setLocale('de');

    expect(find(dock, '.background-trigger .name')?.textContent).toBe('Hintergrund');
    expect([...(dock.shadowRoot?.querySelectorAll('.background') ?? [])].map((choice) => choice.textContent)).toEqual([
      'Weiss',
      'Punkte',
      'Linien 1.–2. Kl.',
      'Linien',
      'Häuschen 5 mm',
      'Häuschen 1 cm',
      'Notenlinien',
    ]);
  });

  describe('"Géométrie"', () => {
    const page = (instruments: InkPageState['instruments']): Pick<InkTargetState, 'page'> => ({
      page: { background: 'dots', instruments },
    });

    const choicesOf = (dock: WbDock): HTMLButtonElement[] => [
      ...(dock.shadowRoot?.querySelectorAll<HTMLButtonElement>('.instrument') ?? []),
    ];

    const pressedOf = (dock: WbDock): (string | null)[] =>
      choicesOf(dock).map((choice) => choice.getAttribute('aria-pressed'));

    it('opens a menu of the instruments, each with its picture and its name, and runs nothing on opening', async () => {
      const ink = fakeInk(page([]));
      inkTargets.attach(ink.target, { signal: attachment.signal });
      const dock = await renderDock();
      const geometry = find<HTMLButtonElement>(dock, '.geometry');
      // jsdom has no popover to show: the menu is asked to open.
      const toggle = vi.spyOn(JlPopover.prototype, 'toggle').mockReturnValue();

      geometry?.click();

      expect(toggle.mock.contexts).toEqual([find(dock, '.geometry-picker')]);
      expect(geometry?.textContent).toBe('Géométrie');
      expect(find<JlPopover>(dock, '.geometry-picker')?.heading.get()).toBe('Géométrie');
      expect(choicesOf(dock).map((choice) => choice.textContent)).toEqual(['Règle', 'Équerre', 'Compas']);
      expect(choicesOf(dock).map((choice) => choice.querySelector<JlIcon>('jl-icon')?.name.get())).toEqual([
        'ruler',
        'triangle-right',
        'drafting-compass',
      ]);
      expect(ink.commands).toEqual([]);
    });

    it('shows or hides the instrument tapped alone, and closes its menu', async () => {
      const ink = fakeInk(page(['setSquare']));
      inkTargets.attach(ink.target, { signal: attachment.signal });
      const dock = await renderDock();
      const hide = vi.spyOn(find<JlPopover>(dock, '.geometry-picker') ?? new JlPopover(), 'hide');

      choicesOf(dock).forEach((choice) => {
        choice.click();
      });

      expect(ink.commands).toEqual(['ruler', 'setSquare', 'compass']);
      expect(hide).toHaveBeenCalledTimes(3);
    });

    it('is pressed while any instrument lies on the board, each choice while its own does', async () => {
      inkTargets.attach(fakeInk(page(['setSquare'])).target, { signal: attachment.signal });
      const dock = await renderDock();
      const geometry = find(dock, '.geometry');
      expect(geometry?.getAttribute('aria-pressed')).toBe('true');
      expect(pressedOf(dock)).toEqual(['false', 'true', 'false']);

      inkTargets.attach(fakeInk(page(['compass', 'ruler'])).target, { signal: attachment.signal });
      expect(geometry?.getAttribute('aria-pressed')).toBe('true');
      expect(pressedOf(dock)).toEqual(['true', 'false', 'true']);

      inkTargets.attach(fakeInk(page([])).target, { signal: attachment.signal });
      expect(geometry?.getAttribute('aria-pressed')).toBe('false');
      expect(pressedOf(dock)).toEqual(['false', 'false', 'false']);
    });

    it('names the instruments in German', async () => {
      inkTargets.attach(fakeInk(page([])).target, { signal: attachment.signal });
      const dock = await renderDock();

      await i18n.setLocale('de');

      expect(find(dock, '.geometry')?.textContent).toBe('Geometrie');
      expect(choicesOf(dock).map((choice) => choice.textContent)).toEqual(['Lineal', 'Geodreieck', 'Zirkel']);
    });
  });

  it('lays the cover over the focused pane with "Rideau", on any app but the launcher, pressed while it covers', async () => {
    const dock = await renderDock();
    const cover = find<HTMLButtonElement>(dock, '.cover');
    expect(find<HTMLElement>(dock, '.cover-group')?.hidden).toBe(true);

    layout.openApp(SCREEN);
    const paneId = layout.current().focusedPaneId;
    expect(find<HTMLElement>(dock, '.cover-group')?.hidden).toBe(false);
    expect(cover?.textContent).toBe('Rideau');
    cover?.click();

    expect(covers.isCovered(paneId)).toBe(true);
    expect(cover?.getAttribute('aria-pressed')).toBe('true');
    cover?.click();
    expect(covers.isCovered(paneId)).toBe(false);
    expect(cover?.getAttribute('aria-pressed')).toBe('false');
  });
});
