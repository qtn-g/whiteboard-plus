import { Jadis } from '@jadis/core';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';

import { WbScreenApp } from '../../src/apps/screen/screen-app';
import { boards } from '../../src/services/boards/boards.service';
import { layout } from '../../src/services/layout/layout.service';
import { createScreenShareService, screenShare } from '../../src/services/screen-share/screen-share.service';
import { fakeDevices, sharing, stubMediaDevices, stubModalDialogs } from './support/fake-capture';

import type { JlButton, JlEmpty } from '@syware/jlib';
import type { ScreenShareService } from '../../src/types/screen-share.types';

const renderScreen = async (service: ScreenShareService = screenShare): Promise<WbScreenApp> => {
  const app = new WbScreenApp();
  app.appContext = { boards, layout, paneId: 'pane-1', screenShare: service, showHeading: () => undefined };
  document.body.append(app);
  await Jadis.settled();
  return app;
};

const videoOf = (app: WbScreenApp): HTMLVideoElement | null | undefined =>
  app.shadowRoot?.querySelector<HTMLVideoElement>('video');

const emptyOf = (app: WbScreenApp): JlEmpty | null | undefined => app.shadowRoot?.querySelector<JlEmpty>('jl-empty');

const shareButtonOf = (app: WbScreenApp): JlButton | null | undefined =>
  app.shadowRoot?.querySelector<JlButton>('.share');

// The app's one screen-share service, on a fake capture: each test ends with nothing shared.
describe('wb-screen-app', () => {
  beforeAll(() => {
    stubModalDialogs();
    stubMediaDevices(fakeDevices(sharing));
  });

  afterEach(() => {
    screenShare.stop();
    document.body.replaceChildren();
  });

  it('offers to share when nothing has been shared yet', async () => {
    // A service of its own: the app's one has shared in other tests already.
    const app = await renderScreen(createScreenShareService<MediaStream>(() => undefined));

    expect(videoOf(app)?.hidden).toBe(true);
    expect(emptyOf(app)?.hidden).toBe(false);
    expect(emptyOf(app)?.heading.get()).toBe('Aucun écran partagé');
    expect(shareButtonOf(app)?.label.get()).toBe('Partager l’écran');
  });

  it('shows the one shared stream in every screen pane, muted and inline so it plays by itself', async () => {
    const [left, right] = [await renderScreen(), await renderScreen()];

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

    const app = await renderScreen();

    expect(videoOf(app)?.srcObject).toBe(screenShare.current());
  });

  it('says when the share has ended, and offers to share again', async () => {
    const app = await renderScreen();
    await screenShare.start();

    screenShare.stop();

    expect(videoOf(app)?.srcObject).toBeNull();
    expect(videoOf(app)?.hidden).toBe(true);
    expect(emptyOf(app)?.heading.get()).toBe('Le partage est arrêté');
    expect(shareButtonOf(app)?.label.get()).toBe('Partager à nouveau');
  });
});
