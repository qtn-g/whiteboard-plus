import { Jadis } from '@jadis/core';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { launcherApp } from '../../src/apps/launcher/launcher.manifest';
import { registerApps } from '../../src/apps/registry';
import { screenApp } from '../../src/apps/screen/screen.manifest';
import { timerApp } from '../../src/apps/timer/timer.manifest';
import { whiteboardApp } from '../../src/apps/whiteboard/whiteboard.manifest';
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

import type { JlIcon } from '@syware/jlib';
import type { BoardBackground } from '../../src/shared.constants';
import type { InkSettings } from '../../src/types/ink.types';
import type { InkCommand, InkTarget, InkTargetState } from '../../src/types/ink-target.types';

const WHITEBOARD = 'whiteboard';

const SCREEN = 'screen';

const TIMER = 'timer';

/** A whiteboard's ink, as its app says it: a zoom, a page with its background, and something drawn. */
const BOARD_INK: Partial<InkTargetState> = {
  isEmpty: false,
  page: { background: 'dots', instruments: [] },
  save: 'ready',
  zoom: 1,
};

const find = <T extends Element>(dock: WbDock, selector: string): T | null | undefined =>
  dock.shadowRoot?.querySelector<T>(selector);

/** Whether an element shows: neither it nor what holds it is hidden. */
const shows = (element: Element | null | undefined): boolean => Boolean(element && !element.closest('[hidden]'));

const shownIn = (dock: WbDock, selector: string): HTMLButtonElement[] =>
  [...(dock.shadowRoot?.querySelectorAll<HTMLButtonElement>(`${selector} button`) ?? [])].filter(shows);

const nameOf = (button: Element | null | undefined): string | null | undefined =>
  button?.querySelector('.name')?.textContent;

const namesIn = (dock: WbDock, selector: string): unknown[] => shownIn(dock, selector).map(nameOf);

const inBar = (dock: WbDock, selector: string): HTMLButtonElement | null | undefined =>
  find<HTMLButtonElement>(dock, `.dock ${selector}`);

const inPanel = (dock: WbDock, selector: string): HTMLButtonElement | null | undefined =>
  find<HTMLButtonElement>(dock, `.overlay ${selector}`);

/** A click with the mouse, as a finger's on the board: `detail` counts it, which the keyboard's does not. */
const tap = (element: Element | null | undefined): void => {
  expect(shows(element)).toBe(true);
  element?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, detail: 1 }));
};

const tapInBar = (dock: WbDock, selector: string): void => tap(inBar(dock, selector));

/** A rare action, as the teacher reaches it: "Plus", then the action. */
const tapInPanel = (dock: WbDock, selector: string): void => {
  tapInBar(dock, '.more');
  tap(inPanel(dock, selector));
};

/** A choice of the strip that is open, by its name. */
const choice = (dock: WbDock, name: string): HTMLButtonElement | undefined =>
  shownIn(dock, '.strip').find((button) => nameOf(button) === name);

const isOpen = (dock: WbDock, selector: string): boolean => shows(find(dock, selector));

/** A key pressed on what has the focus in the bar, as the browser sends it. */
const key = (dock: WbDock, name: string): void => {
  dock.shadowRoot?.activeElement?.dispatchEvent(
    new KeyboardEvent('keydown', { bubbles: true, cancelable: true, composed: true, key: name }),
  );
};

const focusedName = (dock: WbDock): unknown => nameOf(dock.shadowRoot?.activeElement);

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
    releaseInk: () => undefined,
    runInk: (command) => commands.push(command),
    useBackground: (background) => backgrounds.push(background),
    useInkSettings: (each) => chosen.push(each),
  };
  return { backgrounds, chosen, commands, target };
};

// The dock follows the app's one layout service and its one ink target: each test starts from one pane, no ink.
describe('wb-dock', () => {
  let attachment = new AbortController();

  /** The bar, driving some ink. */
  const renderWithInk = async (state: Partial<InkTargetState> = BOARD_INK) => {
    const ink = fakeInk(state);
    inkTargets.attach(ink.target, { signal: attachment.signal });
    return { dock: await renderDock(), ink };
  };

  beforeAll(() => {
    registerApps([launcherApp, whiteboardApp, screenApp, timerApp]);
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
    vi.useRealTimers();
    screenShare.stop();
    document.body.replaceChildren();
    await i18n.setLocale('fr');
  });

  describe('with ink', () => {
    it('is one toolbar of seven named buttons, and shows nothing else while nothing is open', async () => {
      const { dock } = await renderWithInk();

      expect(find(dock, '[role="toolbar"]')?.getAttribute('aria-label')).toBe('Actions');
      expect(namesIn(dock, '.dock')).toEqual([
        'Stylo',
        'Surligneur',
        'Gomme',
        'Déplacer',
        'Annuler',
        'Rétablir',
        'Plus',
      ]);
      expect(namesIn(dock, '.overlay')).toEqual([]);
      expect(shownIn(dock, '.zoom')).toEqual([]);
    });

    it('fills the active pen or highlighter with its own colour, the text on it readable, and says which is active', async () => {
      const { dock } = await renderWithInk();
      const look = (selector: string): unknown[] => {
        const button = inBar(dock, selector);
        return [
          button?.style.getPropertyValue('--fill'),
          button?.style.getPropertyValue('--on-fill'),
          button?.getAttribute('aria-pressed'),
        ];
      };
      const pressed = (): unknown[] =>
        shownIn(dock, '.tools').map((button) => button.getAttribute('aria-pressed') === 'true' && nameOf(button));
      expect(look('.pen')).toEqual(['#1f2328', '#ffffff', 'true']);
      expect(look('.highlighter')).toEqual(['#facc15', '#0a0a0a', 'false']);

      inkTargets.choose({ color: 'orange', highlight: 'pink', tool: 'highlighter' });
      expect(look('.pen')).toEqual(['#ea580c', '#0a0a0a', 'false']);
      expect(look('.highlighter')).toEqual(['#f472b6', '#0a0a0a', 'true']);

      tapInBar(dock, '.eraser');
      expect(pressed()).toEqual([false, false, 'Gomme', false]);
      tapInBar(dock, '.move');
      expect(pressed()).toEqual([false, false, false, 'Déplacer']);
    });

    it('undoes and redoes as far as the history allows, and closes what is open', async () => {
      const { dock, ink } = await renderWithInk({ ...BOARD_INK, canUndo: true });
      expect([inBar(dock, '.undo')?.disabled, inBar(dock, '.redo')?.disabled]).toEqual([false, true]);
      tapInBar(dock, '.pen');

      tapInBar(dock, '.undo');

      expect(ink.commands).toEqual(['undo']);
      expect(isOpen(dock, '.pen-strip')).toBe(false);
    });

    it('has a tab over the active tool alone: its colours, the current one bigger, or the line of the eraser', async () => {
      const { dock } = await renderWithInk();
      const tabs = (): unknown[] =>
        ['.pen', '.highlighter', '.eraser'].map((tool) => shows(inBar(dock, `${tool} .tab`)));
      const dots = (tool: string): unknown[] =>
        [...(dock.shadowRoot?.querySelectorAll<HTMLElement>(`.dock ${tool} .dot`) ?? [])].map((dot) =>
          dot.style.getPropertyValue('--size'),
        );
      expect(tabs()).toEqual([true, false, false]);
      expect(dots('.pen')).toEqual(['18px', '11px', '11px', '11px', '11px', '11px']);
      inkTargets.choose({ color: 'red', highlight: 'blue' });
      expect(dots('.pen')).toEqual(['11px', '11px', '18px', '11px', '11px', '11px']);
      expect(dots('.highlighter')).toEqual(['11px', '11px', '11px', '18px']);

      tapInBar(dock, '.highlighter');
      expect(tabs()).toEqual([false, true, false]);
      tapInBar(dock, '.eraser');
      expect(tabs()).toEqual([false, false, true]);
      expect(inBar(dock, '.eraser .tab')?.querySelectorAll('.tab-line')).toHaveLength(1);
      tapInBar(dock, '.move');
      expect(tabs()).toEqual([false, false, false]);
      inkTargets.choose({ tool: 'select' });
      expect(tabs()).toEqual([false, false, false]);
      inkTargets.choose({ tool: 'pen' });
      tapInBar(dock, '.more');
      expect(tabs()).toEqual([false, false, false]);
      tapInBar(dock, '.more');
      expect(tabs()).toEqual([true, false, false]);
    });

    it('opens the strip with a tap on the active tool or its tab, and only chooses a tool that is not active', async () => {
      const { dock } = await renderWithInk();
      const expanded = (): unknown[] =>
        ['.pen', '.highlighter', '.eraser'].map((tool) => inBar(dock, tool)?.getAttribute('aria-expanded'));
      expect(expanded()).toEqual(['false', 'false', 'false']);

      tap(inBar(dock, '.pen .tab'));

      expect(expanded()).toEqual(['true', 'false', 'false']);
      expect(find(dock, '.pen-strip')?.getAttribute('aria-label')).toBe('Stylo');
      expect(namesIn(dock, '.pen-strip')).toEqual([
        'Noir',
        'Bleu',
        'Rouge',
        'Vert',
        'Orange',
        'Violet',
        'Fin',
        'Moyen',
        'Épais',
      ]);
      expect(
        shownIn(dock, '.pen-strip')
          .filter((button) => button.getAttribute('aria-pressed') === 'true')
          .map(nameOf),
      ).toEqual(['Noir', 'Moyen']);
      expect(shows(inBar(dock, '.pen .tab'))).toBe(false);

      tapInBar(dock, '.highlighter');
      expect(expanded()).toEqual(['false', 'false', 'false']);
      expect(inBar(dock, '.highlighter')?.getAttribute('aria-pressed')).toBe('true');

      tapInBar(dock, '.highlighter');
      expect(expanded()).toEqual(['false', 'true', 'false']);
      expect(namesIn(dock, '.highlighter-strip')).toEqual(['Jaune', 'Vert', 'Rose', 'Bleu', 'Fin', 'Moyen', 'Épais']);
    });

    it("offers the eraser's two ways in its strip, and chooses one with one tap", async () => {
      const { dock, ink } = await renderWithInk();
      tapInBar(dock, '.eraser');
      tapInBar(dock, '.eraser');
      expect(
        shownIn(dock, '.eraser-strip').map((button) => [nameOf(button), button.getAttribute('aria-pressed')]),
      ).toEqual([
        ['Par endroits', 'true'],
        ['Trait entier', 'false'],
      ]);

      tap(choice(dock, 'Trait entier'));

      expect(ink.chosen.at(-1)?.eraser).toBe('stroke');
      expect(isOpen(dock, '.eraser-strip')).toBe(false);
      expect(shows(inBar(dock, '.eraser .tab'))).toBe(true);
    });

    it("applies the colour or the width tapped, each tool's own, closes the strip and brings the tab back", async () => {
      const { dock, ink } = await renderWithInk();
      tapInBar(dock, '.pen');
      tap(choice(dock, 'Rouge'));
      expect(ink.chosen.at(-1)).toMatchObject({ color: 'red', highlight: 'yellow', tool: 'pen' });
      expect(isOpen(dock, '.pen-strip')).toBe(false);
      expect(shows(inBar(dock, '.pen .tab'))).toBe(true);

      tapInBar(dock, '.pen');
      tap(choice(dock, 'Épais'));
      tapInBar(dock, '.highlighter');
      tapInBar(dock, '.highlighter');
      tap(choice(dock, 'Vert'));

      expect(ink.chosen.at(-1)).toMatchObject({
        color: 'red',
        highlight: 'green',
        tool: 'highlighter',
        width: 'thick',
      });
    });

    it('tells a screen reader the colour and the width a tool draws in, its name staying its own', async () => {
      const { dock } = await renderWithInk();
      const said = (tool: string): unknown =>
        find(dock, `#${inBar(dock, tool)?.getAttribute('aria-describedby')}`)?.textContent;

      inkTargets.choose({ color: 'red' });

      expect(nameOf(inBar(dock, '.pen'))).toBe('Stylo');
      expect(said('.pen')).toBe('Couleur : Rouge, Épaisseur : Moyen');
      expect(said('.highlighter')).toBe('Couleur : Jaune, Épaisseur : Moyen');
      expect(said('.eraser')).toBe('Gomme : Par endroits');
      expect(inBar(dock, '.pen .tab')?.getAttribute('aria-hidden')).toBe('true');
    });

    it('closes with a second tap, a tap on the paper of the bar, and Escape, which gives the focus back', async () => {
      const { dock } = await renderWithInk();
      const closings: (() => void)[] = [
        () => tapInBar(dock, '.pen'),
        () => tap(find(dock, '.dock')),
        () => document.body.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Escape' })),
      ];

      const states = closings.map((close) => {
        tapInBar(dock, '.pen');
        const before = isOpen(dock, '.pen-strip');
        close();
        return [before, isOpen(dock, '.pen-strip')];
      });

      expect(states).toEqual([
        [true, false],
        [true, false],
        [true, false],
      ]);
      expect(focusedName(dock)).toBe('Stylo');
    });

    it.each([
      ['a strip', '.pen'],
      ['what "Plus" opens', '.more'],
    ])('closes %s with a press beside it, a drag included, none of it reaching the app', async (_name, opener) => {
      const { dock } = await renderWithInk();
      const app = document.body.appendChild(document.createElement('div'));
      const heard: string[] = [];
      const names = ['pointerdown', 'pointermove', 'pointerup', 'click'];
      names.forEach((name) => {
        app.addEventListener(name, () => heard.push(name));
      });
      const press = (): void => {
        names.forEach((name) => {
          app.dispatchEvent(new MouseEvent(name, { bubbles: true, cancelable: true, composed: true, detail: 1 }));
        });
      };
      tapInBar(dock, opener);

      press();

      expect(namesIn(dock, '.overlay')).toEqual([]);
      expect(heard).toEqual([]);
      press();
      expect(heard).toEqual(names);
    });

    it('shows no context menu on its tools, their tab and their strip', async () => {
      const { dock } = await renderWithInk();
      const isPrevented = (element: Element | null | undefined): boolean =>
        element?.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })) === false;

      expect(
        [
          '.dock .pen',
          '.dock .pen .tab',
          '.dock .highlighter',
          '.dock .eraser',
          '.dock .move',
          '.pen-strip .choice',
        ].filter((selector) => !isPrevented(find(dock, selector))),
      ).toEqual([]);
    });

    it('closes the strip of a tool once another is chosen elsewhere, and all of it once the ink goes', async () => {
      const { dock } = await renderWithInk();
      tapInBar(dock, '.pen');
      inkTargets.choose({ tool: 'eraser' });
      expect(isOpen(dock, '.pen-strip')).toBe(false);

      tapInPanel(dock, '.background');
      expect(isOpen(dock, '.background-choices')).toBe(true);
      const worksheet = new AbortController();
      inkTargets.attach(fakeInk({ save: 'ready', zoom: 1 }).target, { signal: worksheet.signal });
      expect(isOpen(dock, '.background-choices')).toBe(false);

      tapInBar(dock, '.more');
      worksheet.abort();
      attachment.abort();
      expect(isOpen(dock, '.panel')).toBe(false);
      expect(shows(inBar(dock, '.more'))).toBe(false);
    });
  });

  describe('held or swiped', () => {
    /** The pointer on a tool: jsdom lays out nothing, so the choice under it is given. */
    const pointerOn = (dock: WbDock, selector: string) => {
      const button = inBar(dock, selector);
      Object.defineProperty(button, 'offsetHeight', { configurable: true, value: 100 });
      let under: Element | undefined;
      Object.defineProperty(dock.shadowRoot, 'elementFromPoint', { configurable: true, value: () => under ?? null });
      const send = (
        name: string,
        { at: [x, y], buttons }: { readonly at: readonly [number, number]; readonly buttons: number },
      ): void => {
        const event = new PointerEvent(name, {
          bubbles: true,
          button: 0,
          buttons,
          cancelable: true,
          clientX: x,
          clientY: y,
          composed: true,
          detail: name === 'click' ? 1 : 0,
          isPrimary: true,
          pointerId: 1,
        });
        button?.dispatchEvent(event);
      };
      return {
        cancel: () => send('pointercancel', { at: [0, 0], buttons: 0 }),
        down: () => send('pointerdown', { at: [500, 900], buttons: 1 }),
        moveTo: (at: readonly [number, number], over?: Element) => {
          under = over;
          send('pointermove', { at, buttons: 1 });
        },
        /** Goes up where it was last, and clicks the button, as when it is still on it. */
        up: (at: readonly [number, number]) => {
          send('pointerup', { at, buttons: 0 });
          send('click', { at, buttons: 0 });
        },
      };
    };

    it('opens the strip of an inactive tool once held, chooses it, and leaves it open on release', async () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      const inkOf = fakeInk(BOARD_INK);
      inkTargets.attach(inkOf.target, { signal: attachment.signal });
      const dock = document.body.appendChild(new WbDock());
      await vi.advanceTimersByTimeAsync(10);
      const finger = pointerOn(dock, '.highlighter');

      finger.down();
      vi.advanceTimersByTime(379);
      expect(isOpen(dock, '.highlighter-strip')).toBe(false);
      vi.advanceTimersByTime(1);
      expect(isOpen(dock, '.highlighter-strip')).toBe(true);
      finger.up([500, 900]);

      expect(isOpen(dock, '.highlighter-strip')).toBe(true);
      expect(inkOf.chosen.at(-1)).toMatchObject({ highlight: 'yellow', tool: 'highlighter' });
    });

    it('opens with a swipe up, marks the choice slid to, and takes it on release', async () => {
      const { dock, ink } = await renderWithInk();
      const finger = pointerOn(dock, '.pen');
      finger.down();
      finger.moveTo([500, 880]);
      expect(isOpen(dock, '.pen-strip')).toBe(false);
      finger.moveTo([500, 875]);
      expect(isOpen(dock, '.pen-strip')).toBe(true);

      const blue = choice(dock, 'Bleu');
      finger.moveTo([560, 780], blue);
      expect(blue?.classList.contains('aimed')).toBe(true);
      finger.up([560, 780]);

      expect(ink.chosen.at(-1)?.color).toBe('blue');
      expect(isOpen(dock, '.pen-strip')).toBe(false);
      expect(blue?.classList.contains('aimed')).toBe(false);
    });

    it('takes nothing after a quick flick, nor once the system takes the pointer back: the strip stays open', async () => {
      const { dock, ink } = await renderWithInk();
      const finger = pointerOn(dock, '.pen');
      const blue = find(dock, '.pen-strip .color:nth-child(2)') ?? undefined;
      finger.down();
      finger.moveTo([505, 780], blue);
      finger.up([505, 780]);
      expect(isOpen(dock, '.pen-strip')).toBe(true);
      tapInBar(dock, '.pen');

      finger.down();
      finger.moveTo([600, 780], blue);
      finger.cancel();
      expect(isOpen(dock, '.pen-strip')).toBe(true);

      expect(ink.chosen.at(-1)?.color).toBe('black');
    });
  });

  describe('"Déplacer"', () => {
    it('shows its zoom while it is active and "Plus" is closed, and only then', async () => {
      const { dock, ink } = await renderWithInk({ ...BOARD_INK, zoom: 1.5 });
      expect(isOpen(dock, '.zoom')).toBe(false);

      tapInBar(dock, '.move');
      expect(isOpen(dock, '.zoom')).toBe(true);
      expect(find(dock, '.zoom-level')?.textContent).toMatch(/^150\s%$/u);
      expect(find<HTMLElement>(dock, '.zoom-level')?.title).toBe('Revenir à 100 % et au début du tableau');
      expect(shownIn(dock, '.zoom').map((button) => button.getAttribute('aria-label'))).toEqual([
        'Zoom arrière',
        null,
        'Zoom avant',
      ]);
      shownIn(dock, '.zoom').forEach(tap);
      expect(ink.commands).toEqual(['zoomOut', 'zoomReset', 'zoomIn']);

      tapInBar(dock, '.more');
      expect(isOpen(dock, '.zoom')).toBe(false);
      tapInBar(dock, '.more');
      expect(isOpen(dock, '.zoom')).toBe(true);
      tapInBar(dock, '.pen');
      expect(isOpen(dock, '.zoom')).toBe(false);
    });

    it('cannot zoom further than its ends', async () => {
      const { dock } = await renderWithInk({ ...BOARD_INK, zoom: INK_ZOOM.max });
      const ends = (): unknown[] =>
        ['.zoom-out', '.zoom-in'].map((selector) => find<HTMLButtonElement>(dock, selector)?.disabled);
      expect([INK_ZOOM.min, INK_ZOOM.max]).toEqual([0.25, 4]);
      expect(ends()).toEqual([false, true]);

      inkTargets.attach(fakeInk({ ...BOARD_INK, zoom: INK_ZOOM.min }).target, { signal: attachment.signal });

      expect(ends()).toEqual([true, false]);
    });

    it('gives its place to "Figer" over a picture, then "Reprendre", black, once frozen; greyed with no picture', async () => {
      const live = fakeInk({ frame: 'live' });
      inkTargets.attach(live.target, { signal: attachment.signal });
      const dock = await renderDock();
      expect(namesIn(dock, '.tools')).toEqual(['Stylo', 'Surligneur', 'Gomme', 'Figer']);
      tapInBar(dock, '.freeze');
      expect(live.commands).toEqual(['freeze']);

      const frozen = fakeInk({ frame: 'frozen' });
      inkTargets.attach(frozen.target, { signal: attachment.signal });
      expect(namesIn(dock, '.tools')).toEqual(['Stylo', 'Surligneur', 'Gomme', 'Reprendre']);
      expect(inBar(dock, '.freeze')?.classList.contains('active')).toBe(true);
      expect(inBar(dock, '.pen')?.getAttribute('aria-pressed')).toBe('true');
      tapInBar(dock, '.freeze');
      expect(frozen.commands).toEqual(['unfreeze']);

      inkTargets.attach(fakeInk({ frame: 'unavailable' }).target, { signal: attachment.signal });
      expect(nameOf(inBar(dock, '.freeze'))).toBe('Figer');
      expect(inBar(dock, '.freeze')?.disabled).toBe(true);
    });
  });

  describe('"Plus"', () => {
    /** Each action the panel shows, by group, a greyed one in brackets. */
    const groups = (dock: WbDock): Record<string, unknown[]> =>
      Object.fromEntries(
        [...(dock.shadowRoot?.querySelectorAll('.overlay .group') ?? [])].map((group) => [
          group.getAttribute('aria-label') ?? '',
          [...group.querySelectorAll('button')]
            .filter(shows)
            .map((button) => (button.disabled ? `(${nameOf(button)})` : nameOf(button))),
        ]),
      );

    it.each([
      [
        'an empty whiteboard',
        { ...BOARD_INK, isEmpty: true, save: 'empty' } as const,
        ['Sélection', 'Fond', 'Géométrie', '(Enregistrer)', '(Tout effacer)'],
      ],
      ['a whiteboard', BOARD_INK, ['Sélection', 'Fond', 'Géométrie', 'Enregistrer', 'Tout effacer']],
      [
        'a worksheet being drawn',
        { save: 'empty', zoom: 1 } as const,
        ['Sélection', '(Enregistrer)', '(Tout effacer)'],
      ],
      [
        'a worksheet',
        { isEmpty: false, save: 'ready', zoom: 1 } as const,
        ['Sélection', 'Enregistrer', 'Tout effacer'],
      ],
      ['the shared screen', { frame: 'live' } as const, ['Sélection', 'Enregistrer', '(Tout effacer)']],
      [
        'the camera, with no picture',
        { frame: 'unavailable' } as const,
        ['Sélection', '(Enregistrer)', '(Tout effacer)'],
      ],
    ])('shows the actions of %s, in two named groups', async (_name, state, expected) => {
      layout.openApp(WHITEBOARD);
      const { dock } = await renderWithInk(state);

      tapInBar(dock, '.more');

      expect(groups(dock)).toEqual({
        'Sur le tableau': expected,
        'À l’écran': ['Rideau', 'Partager l’écran', 'Diviser', 'Accueil'],
      });
      expect(inBar(dock, '.more')?.getAttribute('aria-expanded')).toBe('true');
    });

    it('swaps or closes a pane in place of "Diviser" once split; and on the apps, no cover, and nowhere to go', async () => {
      layout.openApp(WHITEBOARD);
      layout.split(SCREEN);
      const { dock } = await renderWithInk();
      tapInBar(dock, '.more');
      expect(groups(dock)['À l’écran']).toEqual([
        'Rideau',
        'Partager l’écran',
        'Inverser les panneaux',
        'Plein écran',
        'Accueil',
      ]);

      layout.openApp(LAUNCHER_APP_ID);

      expect(groups(dock)['À l’écran']).toEqual([
        'Partager l’écran',
        'Inverser les panneaux',
        'Plein écran',
        '(Accueil)',
      ]);
    });

    it('does an action with one tap, and closes', async () => {
      layout.openApp(WHITEBOARD);
      const { dock, ink } = await renderWithInk();
      const closed = (selector: string): boolean => {
        tapInPanel(dock, selector);
        return !isOpen(dock, '.overlay.panel');
      };

      expect(['.save', '.clear', '.cover', '.split'].map(closed)).toEqual([true, true, true, true]);

      expect(ink.commands).toEqual(['save', 'clear']);
      expect(layout.current().mode).toBe('split');
    });

    it('shares the screen at once after a first share, and shows it on the left beside the app in use', async () => {
      // The tip shows before the app's first capture only: the share dialog's tests cover it.
      await screenShare.start();
      screenShare.stop();
      layout.openApp(WHITEBOARD);
      const { dock } = await renderWithInk();

      tapInPanel(dock, '.share');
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
      const { dock } = await renderWithInk();

      tapInPanel(dock, '.share');
      await flush();

      expect(layout.current().panes.map((pane) => pane.appId)).toEqual([WHITEBOARD, SCREEN]);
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
      const { dock } = await renderWithInk();

      tapInPanel(dock, '.share');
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
      const { dock } = await renderWithInk();

      tapInPanel(dock, '.unsplit');
      await flush();

      expect(ask).toHaveBeenCalledOnce();
      expect(layout.current().panes.map((pane) => pane.appId)).toEqual([SCREEN]);
      tracking.abort();
    });

    it('goes home to the apps in the focused pane; on the apps already, it can do nothing', async () => {
      const { dock } = await renderWithInk();
      expect(inPanel(dock, '.home')?.disabled).toBe(true);
      expect(nameOf(inPanel(dock, '.home'))).toBe('Accueil');

      layout.openApp(WHITEBOARD);
      expect(inPanel(dock, '.home')?.disabled).toBe(false);
      tapInPanel(dock, '.home');
      await flush();

      expect(layout.current().panes.map((pane) => pane.appId)).toEqual([LAUNCHER_APP_ID]);
    });

    it('asks before "Accueil" drops the ink of its pane, and stays when the teacher keeps it', async () => {
      const ask = vi.spyOn(inkGuard, 'askBefore').mockResolvedValue(false);
      layout.openApp(WHITEBOARD);
      const paneId = layout.current().focusedPaneId;
      const tracking = new AbortController();
      inkGuard.track({ hasInk: () => true, lossQuestion: () => undefined, paneId: () => paneId }, tracking.signal);
      const { dock } = await renderWithInk();

      tapInPanel(dock, '.home');
      await flush();

      expect(ask).toHaveBeenCalledOnce();
      expect(isOpen(dock, '.overlay.panel')).toBe(false);
      expect(layout.current().panes.map((pane) => pane.appId)).toEqual([WHITEBOARD]);
      tracking.abort();
    });

    it('is black, with the lasso, while "Sélection" is active, and "Plus" again with another tool', async () => {
      const { dock, ink } = await renderWithInk();
      const look = (): unknown[] => {
        const more = inBar(dock, '.more');
        return [
          nameOf(more),
          more?.getAttribute('aria-label'),
          more?.querySelector<JlIcon>('jl-icon')?.name.get(),
          more?.classList.contains('active'),
        ];
      };
      expect(look()).toEqual(['Plus', 'Plus', 'ellipsis', false]);

      tapInPanel(dock, '.select');
      expect(ink.chosen.at(-1)?.tool).toBe('select');
      expect(look()).toEqual(['Sélection', 'Plus : Sélection', 'lasso-select', true]);
      tapInBar(dock, '.more');
      expect(isOpen(dock, '.overlay.panel')).toBe(true);
      expect(inPanel(dock, '.select')?.getAttribute('aria-pressed')).toBe('true');

      tapInBar(dock, '.pen');
      expect(look()).toEqual(['Plus', 'Plus', 'ellipsis', false]);
    });

    it('shows the seven backgrounds in its place, the one chosen marked, and takes another with one tap', async () => {
      const page = { background: 'writing', instruments: [] } as const;
      const { dock, ink } = await renderWithInk({ ...BOARD_INK, page });

      tapInPanel(dock, '.background');

      expect(groups(dock)).toEqual({ 'Sur le tableau': [], 'À l’écran': [] });
      expect(find(dock, '.background-choices')?.getAttribute('aria-label')).toBe('Fond de page');
      const choices = shownIn(dock, '.background-choices');
      expect(choices.map((button) => [nameOf(button), button.getAttribute('aria-pressed')])).toEqual([
        ['Blanc', 'false'],
        ['Points', 'false'],
        ['Lignes 1P–2P', 'true'],
        ['Lignes', 'false'],
        ['Carreaux 5 mm', 'false'],
        ['Carreaux 1 cm', 'false'],
        ['Portée', 'false'],
      ]);
      tap(choices[5]);
      expect(ink.backgrounds).toEqual(['squares']);
      expect(isOpen(dock, '.background-choices')).toBe(false);
    });

    it('closes the choices of "Fond" with a tap on "Plus", as its own', async () => {
      const { dock } = await renderWithInk();
      tapInPanel(dock, '.background');

      tapInBar(dock, '.more');

      expect(namesIn(dock, '.overlay')).toEqual([]);
    });

    it('shows the instruments in its place, those on the board marked, and lays one or takes it off with one tap', async () => {
      const page = { background: 'dots', instruments: ['setSquare'] } as const;
      const { dock, ink } = await renderWithInk({ ...BOARD_INK, page });
      tapInBar(dock, '.more');
      expect(inPanel(dock, '.geometry')?.getAttribute('aria-pressed')).toBe('true');
      tap(inPanel(dock, '.geometry'));

      const choices = shownIn(dock, '.instrument-choices');
      expect(choices.map((button) => [nameOf(button), button.getAttribute('aria-pressed')])).toEqual([
        ['Règle', 'false'],
        ['Équerre', 'true'],
        ['Compas', 'false'],
      ]);
      expect(ink.commands).toEqual([]);
      tap(choices[0]);

      expect(ink.commands).toEqual(['ruler']);
      expect(isOpen(dock, '.instrument-choices')).toBe(false);
      inkTargets.attach(fakeInk(BOARD_INK).target, { signal: attachment.signal });
      expect(inPanel(dock, '.geometry')?.getAttribute('aria-pressed')).toBe('false');
    });
  });

  describe('along the keyboard', () => {
    /** Enter on a button: the click a browser sends for it counts no press of a pointer. */
    const enter = (button: HTMLButtonElement | null | undefined): void => {
      button?.focus();
      button?.click();
    };

    it('goes along the buttons with the arrows, Home and End, past those hidden or that can do nothing now', async () => {
      const { dock } = await renderWithInk();
      inBar(dock, '.eraser')?.focus();

      const visited = ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowLeft', 'Home', 'End'].map((name) => {
        key(dock, name);
        return focusedName(dock);
      });

      // "Figer" is hidden; undo and redo have nothing to do.
      expect(visited).toEqual(['Déplacer', 'Plus', 'Stylo', 'Plus', 'Stylo', 'Plus']);
    });

    it('takes the focus into a strip, on its current choice, along its choices, and back with Escape', async () => {
      inkTargets.choose({ color: 'red' });
      const { dock } = await renderWithInk();

      enter(inBar(dock, '.pen'));

      expect(focusedName(dock)).toBe('Rouge');
      const visited = ['ArrowRight', 'ArrowDown', 'ArrowUp', 'End', 'ArrowRight'].map((name) => {
        key(dock, name);
        return focusedName(dock);
      });
      expect(visited).toEqual(['Vert', 'Orange', 'Vert', 'Épais', 'Noir']);
      key(dock, 'Escape');
      expect(focusedName(dock)).toBe('Stylo');
      expect(isOpen(dock, '.pen-strip')).toBe(false);
    });

    it('gives the focus back to its button once a choice is taken', async () => {
      const { dock, ink } = await renderWithInk();
      enter(inBar(dock, '.pen'));

      enter(choice(dock, 'Bleu'));

      expect(ink.chosen.at(-1)?.color).toBe('blue');
      expect(focusedName(dock)).toBe('Stylo');
    });

    it('takes the focus into what "Plus" opens, then into the choices of "Fond", past what is greyed', async () => {
      const { dock } = await renderWithInk({ ...BOARD_INK, save: 'empty' });

      enter(inBar(dock, '.more'));

      expect(focusedName(dock)).toBe('Sélection');
      const visited = ['ArrowRight', 'ArrowRight', 'ArrowRight'].map((name) => {
        key(dock, name);
        return focusedName(dock);
      });
      expect(visited).toEqual(['Fond', 'Géométrie', 'Tout effacer']);
      enter(inPanel(dock, '.background'));
      expect(focusedName(dock)).toBe('Points');
      key(dock, 'Escape');
      expect(focusedName(dock)).toBe('Plus');
    });
  });

  describe('with no ink', () => {
    it('holds the actions on the screen alone: on the apps, no cover, and "Accueil" greyed', async () => {
      const dock = await renderDock();

      expect(namesIn(dock, '.dock')).toEqual(['Partager l’écran', 'Diviser', 'Accueil']);
      expect(inBar(dock, '.home')?.disabled).toBe(true);
      expect(shows(inBar(dock, '.more'))).toBe(false);
    });

    it('offers the cover too on the timer', async () => {
      layout.openApp(TIMER);
      const dock = await renderDock();

      expect(namesIn(dock, '.dock')).toEqual(['Rideau', 'Partager l’écran', 'Diviser', 'Accueil']);
      expect(inBar(dock, '.home')?.disabled).toBe(false);
    });

    it('gives its place to the tools once a pane has ink, and takes it back', async () => {
      const dock = await renderDock();
      inkTargets.attach(fakeInk(BOARD_INK).target, { signal: attachment.signal });
      expect(namesIn(dock, '.dock')).toHaveLength(7);

      attachment.abort();

      expect(namesIn(dock, '.dock')).toEqual(['Partager l’écran', 'Diviser', 'Accueil']);
    });

    it('lays the cover over the focused pane with "Rideau", pressed while it covers', async () => {
      layout.openApp(SCREEN);
      const dock = await renderDock();
      const paneId = layout.current().focusedPaneId;

      tapInBar(dock, '.cover');
      expect(covers.isCovered(paneId)).toBe(true);
      expect(inBar(dock, '.cover')?.getAttribute('aria-pressed')).toBe('true');

      tapInBar(dock, '.cover');
      expect(covers.isCovered(paneId)).toBe(false);
      expect(inBar(dock, '.cover')?.getAttribute('aria-pressed')).toBe('false');
    });

    it('splits from one pane, then offers swap and full screen in place of split', async () => {
      layout.openApp(WHITEBOARD);
      const dock = await renderDock();
      expect(['.split', '.swap', '.unsplit'].map((selector) => inBar(dock, selector)?.hidden)).toEqual([
        false,
        true,
        true,
      ]);

      tapInBar(dock, '.split');

      expect(layout.current().mode).toBe('split');
      expect(['.split', '.swap', '.unsplit'].map((selector) => inBar(dock, selector)?.hidden)).toEqual([
        true,
        false,
        false,
      ]);
      expect(nameOf(inBar(dock, '.unsplit'))).toBe('Plein écran');
    });

    it('keeps the focused pane when back to full screen', async () => {
      layout.split();
      const [left] = layout.current().panes;
      layout.focus(left?.id ?? '');
      const dock = await renderDock();

      tapInBar(dock, '.unsplit');
      await flush();

      expect(layout.current().mode).toBe('single');
      expect(layout.current().panes.map((pane) => pane.id)).toEqual([left?.id]);
    });

    it('swaps the panes', async () => {
      layout.split();
      const ids = layout.current().panes.map((pane) => pane.id);
      const dock = await renderDock();

      tapInBar(dock, '.swap');

      expect(layout.current().panes.map((pane) => pane.id)).toEqual(ids.toReversed());
    });

    it('has no button that lists the apps: "Accueil" leads to them', async () => {
      layout.openApp(WHITEBOARD);
      const dock = await renderDock();

      expect(dock.shadowRoot?.querySelector('.apps')).toBeNull();
    });

    it('offers "share" only while nothing is shared, and says nothing else of the share', async () => {
      const dock = await renderDock();
      expect(inBar(dock, '.share')?.hidden).toBe(false);

      await screenShare.start();

      expect(inBar(dock, '.share')?.hidden).toBe(true);
      expect(find(dock, '.stop-share')).toBeNull();
      screenShare.stop();
      expect(inBar(dock, '.share')?.hidden).toBe(false);
    });
  });

  describe('its label', () => {
    it('names the pane the tools draw in once split, by its side and its app, even with the other focused', async () => {
      layout.openApp(WHITEBOARD);
      const [board] = layout.current().panes;
      inkTargets.attach(fakeInk(BOARD_INK).target, { paneId: board?.id, signal: attachment.signal });
      const dock = await renderDock();
      const label = (): HTMLElement | null | undefined => find<HTMLElement>(dock, '.context-label');
      expect(label()?.hidden).toBe(true);

      // A tap on the other pane, with no ink, leaves the bar on the board.
      layout.split(LAUNCHER_APP_ID);
      expect(label()?.hidden).toBe(false);
      expect(layout.current().focusedPaneId).not.toBe(board?.id);
      expect(find(dock, '.context-label .name')?.textContent).toBe('Tableau blanc');
      expect(find<JlIcon>(dock, '.context-label .side-icon')?.name.get()).toBe('panel-left');
      expect(find(dock, '.context-label .side')?.textContent).toBe('panneau de gauche');
      expect(label()?.title).toBe('Les outils dessinent dans : Tableau blanc, panneau de gauche');

      layout.swap();
      expect(find(dock, '.context-label .side')?.textContent).toBe('panneau de droite');
      expect(find<JlIcon>(dock, '.context-label .side-icon')?.name.get()).toBe('panel-right');

      attachment.abort();
      expect(label()?.hidden).toBe(true);
    });

    it('gives way to what is open', async () => {
      layout.openApp(WHITEBOARD);
      layout.split(LAUNCHER_APP_ID);
      const { dock } = await renderWithInk();
      const isCovered = (): boolean | undefined => find(dock, '.context-label')?.classList.contains('covered');
      expect(isCovered()).toBe(false);

      tapInBar(dock, '.more');
      expect(isCovered()).toBe(true);
      tapInBar(dock, '.more');
      expect(isCovered()).toBe(false);
    });
  });

  it('speaks German in the bar, the strips and what "Plus" opens', async () => {
    const { dock } = await renderWithInk();
    inkTargets.choose({ tool: 'highlighter' });
    tapInBar(dock, '.highlighter');

    await i18n.setLocale('de');

    expect(namesIn(dock, '.dock')).toEqual([
      'Stift',
      'Leuchtstift',
      'Radierer',
      'Verschieben',
      'Rückgängig',
      'Wiederholen',
      'Mehr',
    ]);
    expect(find(dock, '.highlighter-strip')?.getAttribute('aria-label')).toBe('Leuchtstift');
    expect(namesIn(dock, '.highlighter-strip')).toEqual(['Gelb', 'Grün', 'Rosa', 'Blau', 'Dünn', 'Mittel', 'Dick']);
    tapInBar(dock, '.more');
    expect(
      [...(dock.shadowRoot?.querySelectorAll('.overlay .group') ?? [])].map((group) => [
        group.getAttribute('aria-label'),
        group.querySelector('.heading')?.textContent,
      ]),
    ).toEqual([
      ['Auf der Tafel', 'Auf der Tafel'],
      ['Auf dem Bildschirm', 'Auf dem Bildschirm'],
    ]);
    expect(namesIn(dock, '.board-group')).toEqual([
      'Auswahl',
      'Hintergrund',
      'Geometrie',
      'Speichern',
      'Alles löschen',
    ]);
    tap(inPanel(dock, '.select'));
    expect(inBar(dock, '.more')?.getAttribute('aria-label')).toBe('Mehr: Auswahl');
    tapInPanel(dock, '.background');
    expect(namesIn(dock, '.background-choices')).toEqual([
      'Weiss',
      'Punkte',
      'Linien 1.–2. Kl.',
      'Linien',
      'Häuschen 5 mm',
      'Häuschen 1 cm',
      'Notenlinien',
    ]);
  });
});
