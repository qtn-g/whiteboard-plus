import { Jadis } from '@jadis/core';
import { JlPopover } from '@syware/jlib';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { i18n } from '../../src/i18n/i18n';
import { DEFAULT_INK_SETTINGS, INK_ZOOM } from '../../src/ink/ink.constants';
import { covers } from '../../src/services/cover/cover.service';
import { inkGuard } from '../../src/services/ink-guard/ink-guard.service';
import { inkTargets } from '../../src/services/ink-target/ink-target.service';
import { layout } from '../../src/services/layout/layout.service';
import { screenShare } from '../../src/services/screen-share/screen-share.service';
import { LAUNCHER_APP_ID } from '../../src/shared.constants';
import { WbDock } from '../../src/shell/dock';
import { fakeDevices, flush, sharing, stubMediaDevices, stubModalDialogs } from './support/fake-capture';

import type { JlButton } from '@syware/jlib';
import type { BoardBackground } from '../../src/shared.constants';
import type { InkSettings } from '../../src/types/ink.types';
import type { InkCommand, InkTarget, InkTargetState } from '../../src/types/ink-target.types';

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
  const target: InkTarget = {
    inkState: () => ({ canRedo: false, canUndo: false, frame: 'none', isEmpty: true, zoom: undefined, ...state }),
    runInk: (command) => commands.push(command),
    useBackground: (background) => backgrounds.push(background),
    useInkSettings: (each) => chosen.push(each),
  };
  return { backgrounds, chosen, commands, target };
};

// The dock follows the app's one layout service and its one ink target: each test starts from one pane, no ink.
describe('wb-dock', () => {
  let attachment = new AbortController();

  beforeAll(() => {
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
    inkTargets.attach(fakeInk().target, attachment.signal);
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

  it("has no button for the apps: each pane's chip opens them", async () => {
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
    inkTargets.attach(fakeInk().target, board.signal);
    const dock = await renderDock();
    const isOnScreen = (): unknown[] => [
      find<HTMLElement>(dock, '.screen-chip')?.hidden,
      find<HTMLElement>(dock, '.frame')?.hidden,
      find(dock, '.dock')?.classList.contains('on-screen'),
    ];
    expect(isOnScreen()).toEqual([true, true, false]);

    inkTargets.attach(fakeInk({ frame: 'live' }).target, attachment.signal);

    expect(isOnScreen()).toEqual([false, false, true]);
    expect(find(dock, '.screen-chip')?.textContent).toBe('Écran');
    expect(find(dock, '.screen-chip')?.nextElementSibling?.classList.contains('ink-controls')).toBe(true);
    expect(nameOf(buttonOf(dock, '.unsplit'))).toBe('Plein écran');
    expect(buttonOf(dock, '.unsplit')?.hint.get()).toBe('Plein écran');

    attachment.abort();

    expect(isOnScreen()).toEqual([true, true, false]);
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

  it('shows no ink controls while the focused pane has no ink', async () => {
    const dock = await renderDock();
    expect(find<HTMLElement>(dock, '.ink-controls')?.hidden).toBe(true);

    inkTargets.attach(fakeInk().target, attachment.signal);
    expect(find<HTMLElement>(dock, '.ink-controls')?.hidden).toBe(false);

    attachment.abort();
    expect(find<HTMLElement>(dock, '.ink-controls')?.hidden).toBe(true);
  });

  it('offers the pen first, black and medium, each toggle saying whether it is pressed', async () => {
    inkTargets.attach(fakeInk().target, attachment.signal);
    const dock = await renderDock();

    expect(
      ['Stylo', 'Surligneur', 'Gomme', 'Noir', 'Bleu', 'Moyen', 'Fin'].map((name) =>
        toggleNamed(dock, name)?.getAttribute('aria-pressed'),
      ),
    ).toEqual(['true', 'false', 'false', 'true', 'false', 'true', 'false']);
    expect(find(dock, '.swatch')?.parentElement?.getAttribute('aria-label')).toBe('Couleur');
  });

  it('chooses a colour with one tap, for the ink of the focused pane', async () => {
    const ink = fakeInk();
    inkTargets.attach(ink.target, attachment.signal);
    const dock = await renderDock();

    toggleNamed(dock, 'Rouge')?.click();

    expect(ink.chosen.at(-1)).toEqual({ color: 'red', tool: 'pen', width: 'medium' });
    expect(toggleNamed(dock, 'Rouge')?.getAttribute('aria-pressed')).toBe('true');
    expect(toggleNamed(dock, 'Noir')?.getAttribute('aria-pressed')).toBe('false');
  });

  it('shows the colour and the width chosen on their menus, and closes a menu once one is chosen in it', async () => {
    const ink = fakeInk();
    inkTargets.attach(ink.target, attachment.signal);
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

    expect(ink.chosen.at(-1)).toEqual({ color: 'green', tool: 'pen', width: 'thick' });
    expect(find(dock, '.color-trigger')?.getAttribute('aria-label')).toBe('Couleur : Vert');
    expect(find(dock, '.width-trigger')?.getAttribute('aria-label')).toBe('Épaisseur : Épais');
    expect([hideColors, hideWidths].map((hide) => hide.mock.calls.length)).toEqual([1, 1]);
  });

  it('shows the two colours used last beside the menu, one tap away', async () => {
    const ink = fakeInk();
    inkTargets.attach(ink.target, attachment.signal);
    const dock = await renderDock();
    toggleNamed(dock, 'Rouge')?.click();
    toggleNamed(dock, 'Vert')?.click();
    const recent = (): (string | null)[] =>
      [...(dock.shadowRoot?.querySelectorAll('.recent') ?? [])].map((button) => button.getAttribute('aria-label'));
    expect(recent()).toEqual(['Rouge', 'Noir']);

    find<HTMLButtonElement>(dock, '.recent')?.click();

    expect(ink.chosen.at(-1)?.color).toBe('red');
    expect(recent()).toEqual(['Vert', 'Noir']);
  });

  it('hides colours and widths for the eraser', async () => {
    inkTargets.attach(fakeInk().target, attachment.signal);
    const dock = await renderDock();

    toggleNamed(dock, 'Gomme')?.click();

    expect(toggleNamed(dock, 'Gomme')?.getAttribute('aria-pressed')).toBe('true');
    expect(find<HTMLElement>(dock, '.colors')?.hidden).toBe(true);
    expect(find<HTMLElement>(dock, '.widths')?.hidden).toBe(true);
  });

  it('moves the focus along its buttons with the arrows, past those hidden or that can do nothing now', async () => {
    layout.openApp(WHITEBOARD);
    inkTargets.attach(fakeInk().target, attachment.signal);
    const dock = await renderDock();
    const focused = (): Element | null | undefined => dock.shadowRoot?.activeElement;
    const key = (name: string): void => {
      focused()?.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, composed: true, key: name }));
    };
    toggleNamed(dock, 'Gomme')?.click();
    toggleNamed(dock, 'Gomme')?.focus();

    // The eraser hides the colours and widths; nothing is drawn, so undo, redo and clear can do nothing.
    key('ArrowRight');
    expect(focused()).toBe(find(dock, '.cover'));
    key('ArrowRight');
    expect(focused()).toBe(buttonOf(dock, '.share'));
    key('ArrowLeft');
    key('ArrowLeft');
    expect(focused()).toBe(toggleNamed(dock, 'Gomme'));
    key('End');
    expect(focused()).toBe(buttonOf(dock, '.home'));
    key('ArrowRight');
    expect(focused()).toBe(toggleNamed(dock, 'Stylo'));
  });

  it('undoes, redoes and clears the focused ink, as far as its history allows', async () => {
    const ink = fakeInk({ canUndo: true, isEmpty: false });
    inkTargets.attach(ink.target, attachment.signal);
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
    inkTargets.attach(unzoomed.target, attachment.signal);
    const dock = await renderDock();
    expect(find<HTMLElement>(dock, '.zoom')?.hidden).toBe(true);

    const board = fakeInk({ zoom: 1.5 });
    inkTargets.attach(board.target, attachment.signal);
    press(buttonOf(dock, '.zoom-out'));
    press(buttonOf(dock, '.zoom-level'));
    press(buttonOf(dock, '.zoom-in'));

    expect(find<HTMLElement>(dock, '.zoom')?.hidden).toBe(false);
    expect(find(dock, '.zoom-level .level')?.textContent).toMatch(/^150\s%$/u);
    expect(buttonOf(dock, '.zoom-level')?.hint.get()).toBe('Revenir à 100 % et au début du tableau');
    expect(board.commands).toEqual(['zoomOut', 'zoomReset', 'zoomIn']);
  });

  it('cannot zoom further than its ends', async () => {
    inkTargets.attach(fakeInk({ zoom: INK_ZOOM.max }).target, attachment.signal);
    const dock = await renderDock();
    expect([buttonOf(dock, '.zoom-out')?.disabled.get(), buttonOf(dock, '.zoom-in')?.disabled.get()]).toEqual([
      false,
      true,
    ]);

    inkTargets.attach(fakeInk({ zoom: INK_ZOOM.min }).target, attachment.signal);

    expect([buttonOf(dock, '.zoom-out')?.disabled.get(), buttonOf(dock, '.zoom-in')?.disabled.get()]).toEqual([
      true,
      false,
    ]);
  });

  it('shows freeze and save only with a frame, and "resume" once frozen', async () => {
    const frameless = fakeInk();
    inkTargets.attach(frameless.target, attachment.signal);
    const dock = await renderDock();
    expect(find<HTMLElement>(dock, '.frame')?.hidden).toBe(true);

    const waiting = new AbortController();
    inkTargets.attach(fakeInk({ frame: 'unavailable' }).target, waiting.signal);
    expect(find<HTMLElement>(dock, '.frame')?.hidden).toBe(false);
    expect([buttonOf(dock, '.freeze')?.disabled.get(), buttonOf(dock, '.save')?.disabled.get()]).toEqual([true, true]);

    const frozen = fakeInk({ frame: 'frozen' });
    inkTargets.attach(frozen.target, attachment.signal);
    expect(nameOf(buttonOf(dock, '.freeze'))).toBe('Reprendre');
    press(buttonOf(dock, '.freeze'));
    press(buttonOf(dock, '.save'));
    expect(frozen.commands).toEqual(['unfreeze', 'save']);
    waiting.abort();
  });

  it('shows save alone, with nothing to freeze and no screen chip, for ink that saves its page', async () => {
    const worksheet = fakeInk({ canSave: true });
    inkTargets.attach(worksheet.target, attachment.signal);
    const dock = await renderDock();

    expect(find<HTMLElement>(dock, '.frame')?.hidden).toBe(false);
    expect(buttonOf(dock, '.freeze')?.hidden).toBe(true);
    expect(buttonOf(dock, '.save')?.disabled.get()).toBe(false);
    expect(find<HTMLElement>(dock, '.screen-chip')?.hidden).toBe(true);
    press(buttonOf(dock, '.save'));
    expect(worksheet.commands).toEqual(['save']);
  });

  it('offers the page’s background only for ink that has a page, its name beside its icon', async () => {
    inkTargets.attach(fakeInk().target, attachment.signal);
    const dock = await renderDock();
    expect(find<HTMLElement>(dock, '.page')?.hidden).toBe(true);

    inkTargets.attach(fakeInk({ page: { background: 'dots', hasSetSquare: false } }).target, attachment.signal);

    expect(find<HTMLElement>(dock, '.page')?.hidden).toBe(false);
    expect(find(dock, '.background-trigger .name')?.textContent).toBe('Fond');
  });

  it('lists the seven backgrounds by name, rings the one chosen, and chooses another with one tap', async () => {
    const ink = fakeInk({ page: { background: 'writing', hasSetSquare: false } });
    inkTargets.attach(ink.target, attachment.signal);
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
    inkTargets.attach(fakeInk({ page: { background: 'dots', hasSetSquare: false } }).target, attachment.signal);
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

  it('shows or hides the set square with "Géométrie", pressed while it shows', async () => {
    const ink = fakeInk({ page: { background: 'dots', hasSetSquare: true } });
    inkTargets.attach(ink.target, attachment.signal);
    const dock = await renderDock();
    const geometry = find<HTMLButtonElement>(dock, '.geometry');

    expect(geometry?.textContent).toBe('Géométrie');
    expect(geometry?.getAttribute('aria-pressed')).toBe('true');
    geometry?.click();
    expect(ink.commands).toEqual(['setSquare']);

    inkTargets.attach(fakeInk({ page: { background: 'dots', hasSetSquare: false } }).target, attachment.signal);
    expect(geometry?.getAttribute('aria-pressed')).toBe('false');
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
