import { Jadis } from '@jadis/core';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { SCREEN_APP_ID } from '../../src/apps/screen/screen.constants';
import { WbScreenApp } from '../../src/apps/screen/screen-app';
import { boards } from '../../src/services/boards/boards.service';
import { inkGuard } from '../../src/services/ink-guard/ink-guard.service';
import { layout } from '../../src/services/layout/layout.service';
import { createScreenShareService, screenShare } from '../../src/services/screen-share/screen-share.service';
import { worksheets } from '../../src/services/worksheets/worksheets.service';
import { FakeStream, fakeDevices, flush, sharing, stubMediaDevices, stubModalDialogs } from './support/fake-capture';
import { pointer } from './support/pointer';

import type { JlButton, JlEmpty } from '@syware/jlib';
import type { WbInkLayer } from '../../src/ink/ink-layer';
import type { PaneHeading } from '../../src/types/app.types';
import type { InkTarget } from '../../src/types/ink-target.types';
import type { ScreenShareService } from '../../src/types/screen-share.types';
import type { FakeDevices } from './support/fake-capture';

const WHITEBOARD = 'whiteboard';

/** The screen app in the right pane of a split, beside a whiteboard, as the dock's "share" puts it. */
const renderScreen = async (service: ScreenShareService = screenShare) => {
  layout.unsplit(layout.current().focusedPaneId);
  layout.openApp(WHITEBOARD);
  layout.split(SCREEN_APP_ID);
  const paneId = layout.current().focusedPaneId;
  const headings: PaneHeading[] = [];
  const offered: (InkTarget | undefined)[] = [];
  const app = new WbScreenApp();
  app.appContext = {
    boards,
    layout,
    offerInk: (target) => offered.push(target),
    paneId,
    screenShare: service,
    showHeading: (heading) => headings.push(heading),
    worksheets,
  };
  document.body.append(app);
  await Jadis.settled();
  return { app, headings, offered, paneId };
};

const find = <T extends Element>(app: WbScreenApp, selector: string): T | null | undefined =>
  app.shadowRoot?.querySelector<T>(selector);

const textOf = (app: WbScreenApp, selector: string): string | null | undefined => find(app, selector)?.textContent;

const buttonOf = (app: WbScreenApp, selector: string): JlButton | null | undefined => find<JlButton>(app, selector);

const press = (app: WbScreenApp, selector: string): void => {
  buttonOf(app, selector)?.events.emit('press');
};

/** The window's state, and the buttons its bar shows. */
const barOf = (app: WbScreenApp) => ({
  buttons: ['.draw', '.change-source', '.stop', '.close'].filter((selector) => !buttonOf(app, selector)?.hidden),
  state: textOf(app, '.state'),
  title: textOf(app, '.source'),
  view: find<HTMLElement>(app, '.screen')?.dataset.view,
});

const videoOf = (app: WbScreenApp): HTMLVideoElement | null | undefined => find<HTMLVideoElement>(app, 'video');

const emptyOf = (app: WbScreenApp): JlEmpty | null | undefined => find<JlEmpty>(app, 'jl-empty');

const layerOf = (app: WbScreenApp): WbInkLayer | null | undefined => find<WbInkLayer>(app, 'wb-ink-layer');

/** What the browser's own "Stop sharing" does. */
const endShareFromBrowser = (): void => {
  screenShare
    .current()
    ?.getTracks()
    .forEach((track) => {
      track.dispatchEvent(new Event('ended'));
    });
};

const drawOn = (app: WbScreenApp): void => {
  const canvas = layerOf(app)?.shadowRoot?.querySelector('wb-ink-surface')?.shadowRoot?.querySelector('.live');
  if (!canvas) {
    throw new Error('No canvas to draw on.');
  }
  pointer(canvas).down([10, 10]);
  pointer(canvas).up([10, 10]);
};

// The app's one screen-share service, on a fake capture: each test ends with nothing shared.
describe('wb-screen-app', () => {
  let devices: FakeDevices = fakeDevices(sharing);

  beforeAll(() => {
    stubModalDialogs();
  });

  beforeEach(() => {
    devices = fakeDevices(sharing);
    stubMediaDevices(devices);
    // jsdom draws nothing: the ink surfaces skip painting without a 2D context.
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    screenShare.stop();
    document.body.replaceChildren();
  });

  it('offers to share when nothing has been shared yet, under the pane header', async () => {
    // A service of its own: the app's one has shared in other tests already.
    const { app, headings } = await renderScreen(createScreenShareService<MediaStream>(() => undefined));

    expect(barOf(app).view).toBe('idle');
    expect(headings.at(-1)?.drawsOwnBar).toBe(false);
    expect(videoOf(app)?.hidden).toBe(true);
    expect(emptyOf(app)?.hidden).toBe(false);
    expect(emptyOf(app)?.heading.get()).toBe('Aucun écran partagé');
    expect(buttonOf(app, '.share')?.label.get()).toBe('Partager l’écran');
  });

  it('shows the one shared stream in every screen pane, muted and inline so it plays by itself', async () => {
    const [left, right] = [(await renderScreen()).app, (await renderScreen()).app];

    await screenShare.start();

    const stream = screenShare.current();
    expect(stream).toBeDefined();
    [left, right].forEach((app) => {
      expect(videoOf(app)?.srcObject).toBe(stream);
      expect(videoOf(app)?.hidden).toBe(false);
      expect(emptyOf(app)?.hidden).toBe(true);
    });
    expect([videoOf(left)?.muted, videoOf(left)?.autoplay, videoOf(left)?.playsInline]).toEqual([true, true, true]);
  });

  it('shows a stream shared before it opened', async () => {
    await screenShare.start();

    const { app } = await renderScreen();

    expect(videoOf(app)?.srcObject).toBe(screenShare.current());
  });

  it('draws the share in its own window, whose bar replaces the pane header and says what is shared', async () => {
    const { app, headings } = await renderScreen();

    await screenShare.start();

    expect(headings.at(-1)?.drawsOwnBar).toBe(true);
    expect(barOf(app)).toEqual({
      buttons: ['.draw', '.change-source', '.stop'],
      state: 'En direct',
      title: 'Fenêtre',
      view: 'live',
    });
    expect(buttonOf(app, '.stop')?.variant.get()).toBe('primary');
    expect(['.draw', '.change-source', '.stop'].map((selector) => textOf(app, `${selector} .name`))).toEqual([
      'Dessiner',
      'Autre fenêtre',
      'Arrêter',
    ]);
  });

  it('names the source by its title where the browser gives one', async () => {
    devices.getDisplayMedia.mockResolvedValueOnce(new FakeStream({ label: 'Keynote — Les fractions' }));
    const { app } = await renderScreen();

    await screenShare.start();

    expect(barOf(app).title).toBe('Keynote — Les fractions');
  });

  it('goes grey and says so when the browser stops the share, then closes', async () => {
    const { app } = await renderScreen();
    await screenShare.start();
    const [board] = layout.current().panes;

    endShareFromBrowser();

    expect(barOf(app)).toEqual({ buttons: ['.close'], state: '', title: 'Partage arrêté', view: 'ended' });
    expect(textOf(app, '.close .name')).toBe('Fermer');
    expect(videoOf(app)?.hidden).toBe(true);
    expect(emptyOf(app)?.heading.get()).toBe('Le partage est arrêté');
    expect(buttonOf(app, '.share')?.label.get()).toBe('Partager à nouveau');

    press(app, '.close');
    await flush();

    expect(layout.current().panes).toEqual([board]);
  });

  it('shares again from the stopped window', async () => {
    const { app } = await renderScreen();
    await screenShare.start();
    endShareFromBrowser();

    press(app, '.share');
    await flush();

    expect(barOf(app).view).toBe('live');
    expect(videoOf(app)?.srcObject).toBe(screenShare.current());
  });

  it('draws over the screen: "Terminer" pressed, its ink given to the dock, and kept once it stops drawing', async () => {
    const { app, offered } = await renderScreen();
    await screenShare.start();
    const layer = layerOf(app);
    expect(layer?.hidden).toBe(true);

    press(app, '.draw');

    expect(layer?.hidden).toBe(false);
    expect(layer?.frameSource).toBe(app);
    expect(offered.at(-1)).toBe(layer);
    expect(textOf(app, '.draw .name')).toBe('Terminer');
    expect(buttonOf(app, '.draw')?.classList.contains('pressed')).toBe(true);
    drawOn(app);

    press(app, '.draw');

    expect(layer?.hidden).toBe(true);
    expect(offered.at(-1)).toBeUndefined();
    expect(textOf(app, '.draw .name')).toBe('Dessiner');
    expect(app.hasInk()).toBe(true);
  });

  describe('another window', () => {
    /** The browser's picker, open until the test chooses a window or cancels. */
    const holdPicker = () => {
      const picker: { choose: (stream: FakeStream) => void; cancel: () => void } = {
        cancel: () => undefined,
        choose: () => undefined,
      };
      devices.getDisplayMedia.mockImplementationOnce(
        () =>
          new Promise((resolve, reject) => {
            picker.choose = resolve;
            picker.cancel = () => reject(new DOMException('Cancelled', 'NotAllowedError'));
          }),
      );
      return picker;
    };

    it('says a window is being chosen, the current one dimmed, then shows the one chosen', async () => {
      const { app } = await renderScreen();
      await screenShare.start();
      const picker = holdPicker();

      press(app, '.change-source');
      await flush();

      expect(barOf(app)).toMatchObject({ state: '', title: 'Choix d’une fenêtre…', view: 'picking' });
      expect([buttonOf(app, '.draw')?.disabled.get(), buttonOf(app, '.change-source')?.disabled.get()]).toEqual([
        true,
        true,
      ]);
      expect(buttonOf(app, '.stop')?.disabled.get()).toBe(false);
      const chosen = new FakeStream({ label: 'exercices.pdf' });
      picker.choose(chosen);
      await flush();

      expect(barOf(app)).toMatchObject({ state: 'En direct', title: 'exercices.pdf', view: 'live' });
      expect(videoOf(app)?.srcObject).toBe(chosen);
    });

    it('changes nothing when the picker is cancelled', async () => {
      const { app } = await renderScreen();
      await screenShare.start();
      const shared = screenShare.current();
      const picker = holdPicker();

      press(app, '.change-source');
      await flush();
      picker.cancel();
      await flush();

      expect(barOf(app).view).toBe('live');
      expect(screenShare.current()).toBe(shared);
      expect(document.querySelector('jl-dialog[open]')).toBeNull();
    });

    it('asks before erasing the ink drawn over the screen, and erases it once another window is shared', async () => {
      const ask = vi.spyOn(inkGuard, 'ask').mockResolvedValueOnce(false).mockResolvedValueOnce(true);
      const { app } = await renderScreen();
      await screenShare.start();
      press(app, '.draw');
      drawOn(app);

      press(app, '.change-source');
      await flush();
      expect(devices.getDisplayMedia).toHaveBeenCalledOnce();
      expect(app.hasInk()).toBe(true);

      press(app, '.change-source');
      await flush();
      expect(ask).toHaveBeenCalledTimes(2);
      expect(devices.getDisplayMedia).toHaveBeenCalledTimes(2);
      expect(app.hasInk()).toBe(false);
    });
  });

  it('stops the share and closes its window, the other pane taking the whole board', async () => {
    const { app } = await renderScreen();
    await screenShare.start();
    const [board] = layout.current().panes;

    press(app, '.stop');
    await flush();

    expect(screenShare.current()).toBeUndefined();
    expect(layout.current().panes).toEqual([board]);
  });

  it('asks in its own words before its drawing goes while it shares, and leaves the usual question once stopped', async () => {
    const { app } = await renderScreen();
    expect(app.inkLossQuestion()).toBeUndefined();
    await screenShare.start();

    const question = app.inkLossQuestion();

    expect([question?.heading, question?.text, question?.cancelLabel, question?.confirmLabel]).toEqual([
      'Arrêter le partage ?',
      'Le dessin sur l’écran partagé sera effacé. Cela ne peut pas être annulé.',
      'Continuer le partage',
      'Arrêter et effacer',
    ]);
    endShareFromBrowser();
    expect(app.inkLossQuestion()).toBeUndefined();
  });

  it('stops the share from a window shown twice, the other one saying it stopped', async () => {
    const first = await renderScreen();
    await screenShare.start();
    const second = await renderScreen();

    press(second.app, '.stop');
    await flush();

    expect(screenShare.current()).toBeUndefined();
    expect(barOf(first.app).view).toBe('ended');
  });
});
