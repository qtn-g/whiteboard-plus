import { Jadis } from '@jadis/core';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { WbShareDialog } from '../../src/apps/screen/share-dialog';
import { createScreenShareService } from '../../src/services/screen-share/screen-share.service';
import { fakeDevices, flush, refusing, sharing, stubModalDialogs } from './support/fake-capture';
import { browseOn } from './support/platform';

import type { JlButton, JlDialog } from '@syware/jlib';
import type { FakeStream } from './support/fake-capture';

const renderDialog = async (): Promise<WbShareDialog> => {
  const element = document.body.appendChild(new WbShareDialog());
  await Jadis.settled();
  return element;
};

const dialogOf = (element: WbShareDialog): JlDialog | null | undefined =>
  element.shadowRoot?.querySelector<JlDialog>('jl-dialog');

const buttonOf = (element: WbShareDialog, selector: string): JlButton | null | undefined =>
  element.shadowRoot?.querySelector<JlButton>(selector);

describe('wb-share-dialog', () => {
  beforeAll(stubModalDialogs);

  afterEach(() => {
    document.body.replaceChildren();
  });

  it('shows the mirror-loop tip before the first capture, and captures from its button', async () => {
    const devices = fakeDevices(sharing);
    const service = createScreenShareService(() => devices);
    const onShared = vi.fn();
    const element = await renderDialog();

    element.capture({ onShared, service });

    expect(dialogOf(element)?.open.get()).toBe(true);
    expect(dialogOf(element)?.heading.get()).toBe('Partagez une fenêtre, pas l’écran entier');
    expect(devices.getDisplayMedia).not.toHaveBeenCalled();

    buttonOf(element, '.confirm')?.events.emit('press');
    await flush();

    expect(devices.getDisplayMedia).toHaveBeenCalledTimes(1);
    expect(onShared).toHaveBeenCalledTimes(1);
    expect(dialogOf(element)?.open.get()).toBe(false);
  });

  it('captures at once after a first share, without the tip', async () => {
    const devices = fakeDevices(sharing);
    const service = createScreenShareService(() => devices);
    await service.start();
    service.stop();
    const onShared = vi.fn();
    const element = await renderDialog();

    element.capture({ onShared, service });

    expect(devices.getDisplayMedia).toHaveBeenCalledTimes(2);
    await flush();
    expect(onShared).toHaveBeenCalledTimes(1);
    expect(dialogOf(element)?.open.get()).toBe(false);
  });

  it('only shows the screen while it is shared', async () => {
    const devices = fakeDevices(sharing);
    const service = createScreenShareService(() => devices);
    await service.start();
    const onShared = vi.fn();
    const element = await renderDialog();

    element.capture({ onShared, service });

    expect(onShared).toHaveBeenCalledTimes(1);
    expect(devices.getDisplayMedia).toHaveBeenCalledTimes(1);
  });

  it('asks only to try again on Windows, which has no permission of its own to give', async () => {
    browseOn('windows');
    const devices = fakeDevices(refusing('NotAllowedError'));
    const service = createScreenShareService(() => devices);
    const element = await renderDialog();
    element.capture({ onShared: vi.fn(), service });
    buttonOf(element, '.confirm')?.events.emit('press');
    await flush();

    expect(dialogOf(element)?.description.get()).toBe('Si vous avez fermé la fenêtre de choix, appuyez sur Réessayer.');
    expect(element.shadowRoot?.querySelector<HTMLElement>('.steps')?.hidden).toBe(true);
    expect(buttonOf(element, '.confirm')?.label.get()).toBe('Réessayer');
  });

  it('explains the macOS permission when the capture is refused, and tries again from its button', async () => {
    const devices = fakeDevices(refusing('NotAllowedError'));
    const service = createScreenShareService(() => devices);
    const onShared = vi.fn();
    const element = await renderDialog();
    element.capture({ onShared, service });
    buttonOf(element, '.confirm')?.events.emit('press');
    await flush();

    expect(dialogOf(element)?.open.get()).toBe(true);
    expect(dialogOf(element)?.heading.get()).toBe('Le partage d’écran n’a pas démarré');
    expect(element.shadowRoot?.querySelector<HTMLElement>('.steps')?.hidden).toBe(false);
    expect(buttonOf(element, '.confirm')?.label.get()).toBe('Réessayer');

    devices.getDisplayMedia.mockImplementation(sharing);
    buttonOf(element, '.confirm')?.events.emit('press');
    await flush();

    expect(onShared).toHaveBeenCalledTimes(1);
    expect(dialogOf(element)?.open.get()).toBe(false);
  });

  it('offers no retry where the browser cannot capture', async () => {
    const service = createScreenShareService<FakeStream>(() => undefined);
    const element = await renderDialog();
    element.capture({ onShared: vi.fn(), service });
    buttonOf(element, '.confirm')?.events.emit('press');
    await flush();

    expect(dialogOf(element)?.heading.get()).toBe('Ce navigateur ne partage pas l’écran');
    expect(buttonOf(element, '.confirm')?.hidden).toBe(true);
    expect(element.shadowRoot?.querySelector<HTMLElement>('.steps')?.hidden).toBe(true);
  });

  it('captures nothing when the tip is cancelled', async () => {
    const devices = fakeDevices(sharing);
    const service = createScreenShareService(() => devices);
    const onShared = vi.fn();
    const element = await renderDialog();
    element.capture({ onShared, service });

    buttonOf(element, '.dismiss')?.events.emit('press');
    await flush();
    buttonOf(element, '.confirm')?.events.emit('press');
    await flush();

    expect(dialogOf(element)?.open.get()).toBe(false);
    expect(devices.getDisplayMedia).not.toHaveBeenCalled();
    expect(onShared).not.toHaveBeenCalled();
  });
});
