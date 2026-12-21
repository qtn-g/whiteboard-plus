import { Jadis } from '@jadis/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { cameraApp } from '../../src/apps/camera/camera.manifest';
import { WbCameraApp } from '../../src/apps/camera/camera-app';
import { i18n } from '../../src/i18n/i18n';
import { boards } from '../../src/services/boards/boards.service';
import { inkGuard } from '../../src/services/ink-guard/ink-guard.service';
import { layout } from '../../src/services/layout/layout.service';
import { notifier } from '../../src/services/notifier/notifier.service';
import { screenShare } from '../../src/services/screen-share/screen-share.service';
import { settings } from '../../src/services/settings/settings.service';
import { worksheets } from '../../src/services/worksheets/worksheets.service';
import { FakeCameras, FakeStream, flush, stubCameras } from './support/fake-capture';
import { browseOn } from './support/platform';
import { pointer } from './support/pointer';

import type { JlButton, JlEmpty } from '@syware/jlib';
import type { WbInkLayer } from '../../src/ink/ink-layer';
import type { PaneHeading } from '../../src/types/app.types';
import type { InkTarget } from '../../src/types/ink-target.types';
import type { CameraPaneState, HeldCamera, RenderedCamera } from '../types/camera-app.test.types';
import type { FakeCamera } from './support/fake-capture';

const IPEVO: FakeCamera = { deviceId: 'ipevo', label: 'IPEVO V4K (1778:d002)' };

const FACETIME: FakeCamera = { deviceId: 'facetime', label: 'FaceTime HD Camera' };

/** The camera's picture, as the board's camera gives it. */
const PICTURE = { height: 1080, width: 1920 };

/** A camera kept at an earlier lesson, unplugged since: the browser gives its own first choice. */
const UNPLUGGED = 'unplugged-camera';

const renderCamera = async (): Promise<RenderedCamera> => {
  const headings: PaneHeading[] = [];
  const offered: (InkTarget | undefined)[] = [];
  const app = new WbCameraApp();
  app.appContext = {
    boards,
    layout,
    offerInk: (target) => offered.push(target),
    paneId: layout.current().focusedPaneId,
    screenShare,
    showHeading: (heading) => headings.push(heading),
    worksheets,
  };
  document.body.append(app);
  await Jadis.settled();
  return { app, headings, offered };
};

const find = <T extends Element>(app: WbCameraApp, selector: string): T | null | undefined =>
  app.shadowRoot?.querySelector<T>(selector);

const emptyOf = (app: WbCameraApp): JlEmpty | null | undefined => find<JlEmpty>(app, 'jl-empty');

const buttonOf = (app: WbCameraApp): JlButton | null | undefined => find<JlButton>(app, '.start');

const videoOf = (app: WbCameraApp): HTMLVideoElement | null | undefined => find<HTMLVideoElement>(app, 'video');

const layerOf = (app: WbCameraApp): WbInkLayer | null | undefined => find<WbInkLayer>(app, 'wb-ink-layer');

/** What the pane shows without a picture: its heading, its line, and its button, if any. */
const stateOf = (app: WbCameraApp): CameraPaneState => {
  const button = buttonOf(app);
  return {
    button: button?.hidden ? undefined : button?.label.get(),
    heading: emptyOf(app)?.heading.get(),
    text: emptyOf(app)?.description.get(),
  };
};

const turnOn = async (app: WbCameraApp): Promise<void> => {
  buttonOf(app)?.events.emit('press');
  await flush();
};

const drawOn = (app: WbCameraApp): void => {
  const canvas = layerOf(app)?.shadowRoot?.querySelector('wb-ink-surface')?.shadowRoot?.querySelector('.live');
  if (!canvas) {
    throw new Error('No canvas to draw on.');
  }
  pointer(canvas).down([10, 10]);
  pointer(canvas).up([10, 10]);
};

const switchCamera = async (headings: readonly PaneHeading[]): Promise<void> => {
  headings.at(-1)?.action?.run();
  await flush();
};

/** The stream the camera's video shows. */
const shownOf = (app: WbCameraApp): FakeStream | undefined => {
  const shown: unknown = videoOf(app)?.srcObject;
  return shown instanceof FakeStream ? shown : undefined;
};

/** `getUserMedia` held until the test lets it answer. */
const holdCamera = (cameras: FakeCameras): HeldCamera => {
  const held: HeldCamera = {
    give: () => undefined,
    refuse: () => undefined,
  };
  cameras.getUserMedia.mockImplementationOnce(
    () =>
      new Promise((resolve, reject) => {
        held.give = resolve;
        held.refuse = (name) => reject(new DOMException('Refused', name));
      }),
  );
  return held;
};

describe('wb-camera-app', () => {
  let cameras = new FakeCameras([IPEVO]);

  beforeEach(() => {
    cameras = new FakeCameras([IPEVO]);
    stubCameras(cameras);
    settings.set('camera', UNPLUGGED);
    // jsdom has no camera picture, nor draws: the video says the camera's size, and the ink skips painting.
    vi.spyOn(HTMLVideoElement.prototype, 'videoWidth', 'get').mockReturnValue(PICTURE.width);
    vi.spyOn(HTMLVideoElement.prototype, 'videoHeight', 'get').mockReturnValue(PICTURE.height);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    document.body.replaceChildren();
    await i18n.setLocale('fr');
  });

  it('opens with its camera off, asking for none, under its own header', async () => {
    const { app, headings, offered } = await renderCamera();

    expect(stateOf(app)).toEqual({
      button: 'Allumer la caméra',
      heading: 'Caméra éteinte',
      text: 'Posez une feuille sous la caméra de documents branchée à ce Mac, ou sous sa caméra intégrée.',
    });
    expect(cameras.getUserMedia).not.toHaveBeenCalled();
    expect(videoOf(app)?.hidden).toBe(true);
    expect(headings.at(-1)).toEqual({ action: undefined, drawsOwnBar: false, status: '', subject: '' });
    expect(offered.filter((target) => target !== undefined)).toEqual([]);
  });

  it('asks for video only, at the board’s size, within the tap, and says it starts while it does', async () => {
    const held = holdCamera(cameras);
    const { app } = await renderCamera();

    buttonOf(app)?.events.emit('press');

    expect(cameras.getUserMedia).toHaveBeenCalledOnce();
    expect(cameras.getUserMedia.mock.calls[0]?.[0]).toMatchObject({
      audio: false,
      video: { height: { ideal: 1080 }, width: { ideal: 1920 } },
    });
    expect(stateOf(app).heading).toBe('Démarrage de la caméra…');
    expect(buttonOf(app)?.disabled.get()).toBe(true);

    held.give(new FakeStream({ deviceId: IPEVO.deviceId, label: IPEVO.label }));
    await flush();

    expect(emptyOf(app)?.hidden).toBe(true);
  });

  it('shows the camera’s picture, unmirrored, with its name in the header and its ink given to the dock', async () => {
    const { app, headings, offered } = await renderCamera();

    await turnOn(app);

    const video = videoOf(app);
    expect(shownOf(app)?.track.label).toBe(IPEVO.label);
    expect([video?.hidden, video?.muted, video?.autoplay, video?.playsInline]).toEqual([false, true, true, true]);
    expect(headings.at(-1)).toMatchObject({ action: undefined, drawsOwnBar: false, status: '', subject: 'IPEVO V4K' });
    const layer = layerOf(app);
    expect(offered.at(-1)).toBe(layer);
    expect(layer?.frameSource).toBe(app);
    expect(layer?.inkState()).toMatchObject({ frame: 'live', zoom: undefined });
    expect(layer?.inkState().page).toBeUndefined();
  });

  describe('another camera', () => {
    it('shows "Autre caméra" while two cameras or more are plugged in', async () => {
      const { app, headings } = await renderCamera();
      await turnOn(app);
      expect(headings.at(-1)?.action).toBeUndefined();

      cameras.plug([IPEVO, FACETIME]);
      await flush();

      expect(headings.at(-1)?.action).toMatchObject({
        hint: 'Montrer la caméra suivante branchée à ce Mac',
        icon: 'switch-camera',
        label: 'Autre caméra',
      });

      cameras.plug([FACETIME]);
      await flush();

      expect(headings.at(-1)?.action).toBeUndefined();
    });

    it('shows the next camera, and stops the old one only once the next one’s picture is there', async () => {
      cameras.plug([IPEVO, FACETIME]);
      const { app, headings } = await renderCamera();
      await turnOn(app);
      const first = shownOf(app);
      const held = holdCamera(cameras);

      await switchCamera(headings);

      expect(cameras.getUserMedia.mock.calls[1]?.[0]).toMatchObject({ video: { deviceId: { exact: 'facetime' } } });
      expect(shownOf(app)).toBe(first);
      expect(first?.track.isStopped).toBe(false);

      const next = new FakeStream({ deviceId: FACETIME.deviceId, label: FACETIME.label });
      held.give(next);
      await flush();

      expect(shownOf(app)).toBe(next);
      expect(first?.track.isStopped).toBe(true);
      expect(headings.at(-1)?.subject).toBe('FaceTime HD Camera');
    });

    it('keeps the camera shown, its ink with it, and warns when the next one does not start', async () => {
      const notify = vi.spyOn(notifier, 'notify').mockImplementation(() => undefined);
      cameras.plug([IPEVO, FACETIME]);
      const { app, headings } = await renderCamera();
      await turnOn(app);
      const first = shownOf(app);
      drawOn(app);
      vi.spyOn(inkGuard, 'ask').mockResolvedValue(true);
      cameras.getUserMedia.mockRejectedValueOnce(new DOMException('In use', 'NotReadableError'));

      await switchCamera(headings);

      expect(shownOf(app)).toBe(first);
      expect(first?.track.isStopped).toBe(false);
      expect(app.hasInk()).toBe(true);
      expect(notify).toHaveBeenCalledWith({
        heading: 'L’autre caméra n’a pas démarré',
        text: '« FaceTime HD Camera » n’a pas pu s’allumer. La caméra montrée reste.',
        tone: 'warn',
      });
    });

    it('asks before erasing the ink, changes nothing when kept, and erases ink and frozen picture once switched', async () => {
      const ask = vi.spyOn(inkGuard, 'ask').mockResolvedValueOnce(false).mockResolvedValueOnce(true);
      cameras.plug([IPEVO, FACETIME]);
      const { app, headings } = await renderCamera();
      await turnOn(app);
      drawOn(app);
      layerOf(app)?.runInk('freeze');

      await switchCamera(headings);

      expect(cameras.getUserMedia).toHaveBeenCalledOnce();
      expect(layerOf(app)?.inkState().frame).toBe('frozen');

      await switchCamera(headings);

      expect(ask).toHaveBeenCalledTimes(2);
      expect(shownOf(app)?.track.label).toBe(FACETIME.label);
      expect(app.hasInk()).toBe(false);
      expect(layerOf(app)?.inkState().frame).toBe('live');
    });

    it('asks nothing without ink', async () => {
      const ask = vi.spyOn(inkGuard, 'ask');
      cameras.plug([IPEVO, FACETIME]);
      const { app, headings } = await renderCamera();
      await turnOn(app);

      await switchCamera(headings);

      expect(ask).not.toHaveBeenCalled();
      expect(shownOf(app)?.track.label).toBe(FACETIME.label);
    });

    it('keeps the camera chosen, and asks for it at the next start, after a reload too', async () => {
      cameras.plug([IPEVO, FACETIME]);
      const first = await renderCamera();
      await turnOn(first.app);
      await switchCamera(first.headings);
      expect(settings.get('camera')).toBe('facetime');
      first.app.remove();

      const { app } = await renderCamera();
      await turnOn(app);

      expect(cameras.getUserMedia.mock.calls.at(-1)?.[0]).toMatchObject({ video: { deviceId: { ideal: 'facetime' } } });
      expect(shownOf(app)?.track.label).toBe(FACETIME.label);
    });
  });

  it('freezes the picture under the ink while the camera goes on, and shows it live again', async () => {
    const { app } = await renderCamera();
    await turnOn(app);
    drawOn(app);
    const layer = layerOf(app);

    layer?.runInk('freeze');

    expect(layer?.inkState().frame).toBe('frozen');
    expect(shownOf(app)?.track.isStopped).toBe(false);

    layer?.runInk('unfreeze');

    expect(layer?.inkState()).toMatchObject({ frame: 'live', isEmpty: false });
  });

  it('holds ink to lose with a stroke, and with a frozen picture alone', async () => {
    const { app } = await renderCamera();
    await turnOn(app);
    expect(app.hasInk()).toBe(false);

    layerOf(app)?.runInk('freeze');
    expect(app.hasInk()).toBe(true);

    layerOf(app)?.runInk('unfreeze');
    drawOn(app);
    expect(app.hasInk()).toBe(true);
  });

  it('turns its camera off once its pane closes or shows another app', async () => {
    const { app } = await renderCamera();
    await turnOn(app);
    const shown = shownOf(app);

    app.remove();
    await flush();

    expect(shown?.track.isStopped).toBe(true);
  });

  it('turns off a camera that starts once its pane is gone', async () => {
    const held = holdCamera(cameras);
    const { app } = await renderCamera();
    buttonOf(app)?.events.emit('press');
    app.remove();
    await flush();

    const late = new FakeStream({ deviceId: IPEVO.deviceId });
    held.give(late);
    await flush();

    expect(late.track.isStopped).toBe(true);
  });

  it('gives each pane its own camera: closing or switching one leaves the other on', async () => {
    cameras.plug([IPEVO, FACETIME]);
    const [left, right] = [await renderCamera(), await renderCamera()];
    await turnOn(left.app);
    await turnOn(right.app);
    const [leftShown, rightShown] = [shownOf(left.app), shownOf(right.app)];
    expect(leftShown).not.toBe(rightShown);

    await switchCamera(left.headings);
    const leftSwitched = shownOf(left.app);
    expect(leftShown?.track.isStopped).toBe(true);
    expect(rightShown?.track.isStopped).toBe(false);

    left.app.remove();
    await flush();

    expect(leftSwitched?.track.isStopped).toBe(true);
    expect(rightShown?.track.isStopped).toBe(false);
  });

  describe('a camera that stops by itself', () => {
    it('says so, gives the dock no ink, and shows the ink again once on again', async () => {
      const { app, headings, offered } = await renderCamera();
      await turnOn(app);
      drawOn(app);

      shownOf(app)?.track.end();

      expect(stateOf(app)).toEqual({
        button: 'Rallumer la caméra',
        heading: 'La caméra s’est arrêtée',
        text: 'Elle a été débranchée ou prise par une autre application. Rallumez-la pour revoir la feuille.',
      });
      expect(emptyOf(app)?.hidden).toBe(false);
      expect(layerOf(app)?.hidden).toBe(true);
      expect(offered.at(-1)).toBeUndefined();
      expect(headings.at(-1)?.action).toBeUndefined();

      await turnOn(app);

      expect(emptyOf(app)?.hidden).toBe(true);
      expect(layerOf(app)?.hidden).toBe(false);
      expect(offered.at(-1)).toBe(layerOf(app));
      expect(app.hasInk()).toBe(true);
    });

    it('keeps a frozen picture and its ink, saved still, and says it stopped once it is let go', async () => {
      const { app, headings, offered } = await renderCamera();
      await turnOn(app);
      drawOn(app);
      const layer = layerOf(app);
      layer?.runInk('freeze');

      shownOf(app)?.track.end();

      expect(emptyOf(app)?.hidden).toBe(true);
      expect(layer?.hidden).toBe(false);
      expect(offered.at(-1)).toBe(layer);
      expect(layer?.inkState().frame).toBe('frozen');
      expect(headings.at(-1)).toMatchObject({ status: 'Caméra arrêtée', subject: 'IPEVO V4K' });
      const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
      layer?.runInk('save');
      expect(click).toHaveBeenCalledOnce();

      layer?.runInk('unfreeze');

      expect(stateOf(app).heading).toBe('La caméra s’est arrêtée');
      expect(emptyOf(app)?.hidden).toBe(false);
      expect(offered.at(-1)).toBeUndefined();
      expect(headings.at(-1)?.status).toBe('');
    });
  });

  describe('a camera that does not start', () => {
    it.each([
      [
        'NotAllowedError',
        'La caméra n’a pas démarré',
        'Touchez « Réessayer », puis acceptez quand le navigateur demande la caméra. S’il ne demande plus rien, autorisez la caméra dans les réglages du navigateur pour ce site.',
      ],
      ['NotFoundError', 'Aucune caméra trouvée', 'Branchez une caméra à ce Mac, puis touchez « Réessayer ».'],
      [
        'NotReadableError',
        'La caméra est déjà utilisée',
        'Une autre application s’en sert. Fermez-la, puis touchez « Réessayer ».',
      ],
      [
        'TypeError',
        'La caméra n’a pas démarré',
        'Le navigateur n’a pas pu l’allumer. Réessayez ; si cela se répète, quittez et rouvrez le navigateur.',
      ],
    ])('says why after %s, and asks again with "Réessayer"', async (name, heading, text) => {
      cameras.getUserMedia.mockRejectedValueOnce(new DOMException('No camera', name));
      const { app } = await renderCamera();

      await turnOn(app);

      expect(stateOf(app)).toEqual({ button: 'Réessayer', heading, text });

      await turnOn(app);

      expect(cameras.getUserMedia).toHaveBeenCalledTimes(2);
      expect(emptyOf(app)?.hidden).toBe(true);
      expect(shownOf(app)?.track.label).toBe(IPEVO.label);
    });

    it('says a browser with no camera cannot use one, with nothing to try again', async () => {
      stubCameras(undefined);
      const { app } = await renderCamera();

      await turnOn(app);

      expect(stateOf(app)).toEqual({
        button: undefined,
        heading: 'Ce navigateur n’utilise pas de caméra',
        text: 'Ouvrez Whiteboard+ dans Chrome ou Safari, à jour.',
      });
    });

    it('gives macOS’s own steps when refused on a Mac, and none elsewhere', async () => {
      cameras.getUserMedia.mockRejectedValue(new DOMException('Refused', 'NotAllowedError'));
      const mac = await renderCamera();
      await turnOn(mac.app);
      const steps = find<HTMLElement>(mac.app, '.steps');

      expect(steps?.hidden).toBe(false);
      expect([...(steps?.querySelectorAll('p, li') ?? [])].map((step) => step.textContent)).toEqual([
        'Si macOS bloque la caméra, autorisez le navigateur :',
        'Ouvrez Réglages Système → Confidentialité et sécurité → Caméra.',
        'Activez votre navigateur dans la liste.',
        'Quittez le navigateur, puis rouvrez-le.',
      ]);

      browseOn('windows');
      const windows = await renderCamera();
      await turnOn(windows.app);

      expect(find<HTMLElement>(windows.app, '.steps')?.hidden).toBe(true);
      cameras.getUserMedia.mockRejectedValueOnce(new DOMException('No camera', 'NotFoundError'));
      browseOn('mac');
      await turnOn(mac.app);
      expect(find<HTMLElement>(mac.app, '.steps')?.hidden).toBe(true);
    });
  });

  it('speaks German', async () => {
    await i18n.setLocale('de');
    cameras.plug([IPEVO, FACETIME]);
    const { app, headings } = await renderCamera();

    expect(i18n.t(cameraApp.titleKey)).toBe('Dokumentenkamera');
    expect(stateOf(app)).toMatchObject({ button: 'Kamera einschalten', heading: 'Kamera ausgeschaltet' });

    await turnOn(app);

    expect(headings.at(-1)?.action?.label).toBe('Andere Kamera');
    shownOf(app)?.track.end();
    expect(stateOf(app).heading).toBe('Die Kamera ist aus');
    cameras.getUserMedia.mockRejectedValueOnce(new DOMException('No camera', 'NotFoundError'));
    await turnOn(app);
    expect(stateOf(app).heading).toBe('Keine Kamera gefunden');
  });
});
