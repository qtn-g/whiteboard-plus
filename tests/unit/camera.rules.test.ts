import { afterEach, describe, expect, it } from 'vitest';

import { cameraErrorOf, cameraName, isCameraSupported, nextCamera } from '../../src/apps/camera/camera.rules';
import { i18n } from '../../src/i18n/i18n';

import type { CameraInfo } from '../../src/types/camera.types';

const camera = (deviceId: string): CameraInfo => ({ deviceId, label: `Caméra ${deviceId}` });

const CAMERAS = [camera('ipevo'), camera('facetime'), camera('iphone')];

describe('cameraName', () => {
  afterEach(async () => {
    await i18n.setLocale('fr');
  });

  it('names a camera by its label, without the USB id Chrome adds in brackets', () => {
    expect(cameraName({ label: 'IPEVO V4K (1778:d002)', number: 1 })).toBe('IPEVO V4K');
    expect(cameraName({ label: 'FaceTime HD Camera', number: 2 })).toBe('FaceTime HD Camera');
  });

  it('keeps brackets that are not a USB id', () => {
    expect(cameraName({ label: 'Caméra de bureau (salle 12)', number: 1 })).toBe('Caméra de bureau (salle 12)');
  });

  it('names a camera with no label by its place in the list, in the language shown', async () => {
    expect(cameraName({ label: '', number: 2 })).toBe('Caméra 2');
    expect(cameraName({ label: '  ', number: 3 })).toBe('Caméra 3');

    await i18n.setLocale('de');

    expect(cameraName({ label: '', number: 2 })).toBe('Kamera 2');
  });
});

describe('nextCamera', () => {
  it('goes to the next camera in the order the browser lists them, and from the last back to the first', () => {
    expect(nextCamera({ cameras: CAMERAS, currentId: 'ipevo' })).toBe('facetime');
    expect(nextCamera({ cameras: CAMERAS, currentId: 'facetime' })).toBe('iphone');
    expect(nextCamera({ cameras: CAMERAS, currentId: 'iphone' })).toBe('ipevo');
  });

  it('goes to the first camera when the current one is no longer listed', () => {
    expect(nextCamera({ cameras: CAMERAS, currentId: 'unplugged' })).toBe('ipevo');
    expect(nextCamera({ cameras: CAMERAS, currentId: undefined })).toBe('ipevo');
  });

  it('has none to go to with no camera listed', () => {
    expect(nextCamera({ cameras: [], currentId: 'ipevo' })).toBeUndefined();
  });
});

describe('cameraErrorOf', () => {
  it.each([
    ['NotAllowedError', 'blocked'],
    ['SecurityError', 'blocked'],
    ['NotFoundError', 'notFound'],
    ['OverconstrainedError', 'notFound'],
    ['NotReadableError', 'busy'],
    ['AbortError', 'busy'],
    ['TypeError', 'failed'],
  ])('says a camera that failed with %s is %s', (name, error) => {
    expect(cameraErrorOf(new DOMException('No camera', name))).toBe(error);
  });

  it('says anything else failed', () => {
    expect(cameraErrorOf('broken')).toBe('failed');
    expect(cameraErrorOf(undefined)).toBe('failed');
  });
});

describe('isCameraSupported', () => {
  it('says a browser with no getUserMedia has no camera', () => {
    expect(isCameraSupported({ getUserMedia: () => Promise.reject(new Error('unused')) })).toBe(true);
    expect(isCameraSupported({})).toBe(false);
    expect(isCameraSupported(undefined)).toBe(false);
  });
});
