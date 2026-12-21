import { expect } from '@playwright/test';

import type { Page } from '@playwright/test';

/** The name the stand-in's `getDisplayMedia` carries, so a test can tell it from the browser's own. */
const STAND_IN_NAME = 'standInGetDisplayMedia';

/**
 * A stand-in for the Mac's screen: headless browsers cannot capture a real window, so `getDisplayMedia` gives a
 * canvas drawn as a slide. It replaces the method on `MediaDevices.prototype`, where every browser declares it, rather
 * than on `navigator.mediaDevices`: WebKit kept its own there, which waits for a picker a headless browser never
 * shows. The real capture is on the manual checklist.
 */
export const fakeScreenCapture = async (page: Page): Promise<void> => {
  await page.addInitScript((name) => {
    if (typeof MediaDevices === 'undefined') {
      return;
    }
    const standIn = async (): Promise<MediaStream> => {
      const canvas = document.createElement('canvas');
      canvas.width = 1600;
      canvas.height = 900;
      const draw = (): void => {
        const context = canvas.getContext('2d');
        if (!context) {
          return;
        }
        context.fillStyle = '#e0f2fe';
        context.fillRect(0, 0, 1600, 900);
        context.fillStyle = '#0c4a6e';
        context.font = 'bold 110px sans-serif';
        context.fillText('Les fractions', 380, 300);
      };
      draw();
      setInterval(draw, 100);
      return canvas.captureStream(10);
    };
    Object.defineProperty(standIn, 'name', { value: name });
    Object.defineProperty(MediaDevices.prototype, 'getDisplayMedia', {
      configurable: true,
      value: standIn,
      writable: true,
    });
  }, STAND_IN_NAME);
};

/** Why the stand-in cannot share a screen in this browser; undefined when it can. */
export const screenCaptureMissing = (page: Page): Promise<string | undefined> =>
  page.evaluate((name) => {
    if (navigator.mediaDevices?.getDisplayMedia?.name !== name) {
      return 'the stand-in for getDisplayMedia is not in place in this browser';
    }
    return typeof HTMLCanvasElement.prototype.captureStream === 'function'
      ? undefined
      : 'this browser has no canvas.captureStream for the stand-in';
  }, STAND_IN_NAME);

/** Draws a stroke with the board's one pointer, as macOS reports a touch. */
export const drawStroke = async (page: Page, points: readonly (readonly [number, number])[]): Promise<void> => {
  const [first, ...rest] = points;
  if (!first) {
    return;
  }
  await page.mouse.move(first[0], first[1]);
  await page.mouse.down();
  for (const [x, y] of rest) {
    await page.mouse.move(x, y, { steps: 5 });
  }
  await page.mouse.up();
};

/** The number of strokes on every ink surface of the page, shadow roots included. */
export const strokeCounts = (page: Page): Promise<number[]> =>
  page.evaluate(() => {
    const surfaces: Element[] = [];
    const walk = (root: Document | ShadowRoot): void => {
      root.querySelectorAll('*').forEach((element) => {
        if (element.tagName === 'WB-INK-SURFACE') {
          surfaces.push(element);
        }
        if (element.shadowRoot) {
          walk(element.shadowRoot);
        }
      });
    };
    walk(document);
    return surfaces.map((surface) =>
      'strokes' in surface && typeof surface.strokes === 'function' ? surface.strokes().length : -1,
    );
  });

/** The number of boards the browser keeps, read from the app's database. */
export const keptBoardCount = (page: Page): Promise<number> =>
  page.evaluate(
    () =>
      new Promise<number>((resolve, reject) => {
        const opening = indexedDB.open('whiteboard-plus');
        opening.onerror = () => reject(opening.error);
        opening.onsuccess = () => {
          const database = opening.result;
          const counting = database.transaction('boards').objectStore('boards').count();
          counting.onsuccess = () => {
            resolve(counting.result);
            database.close();
          };
          counting.onerror = () => reject(counting.error);
        };
      }),
  );

/**
 * This computer as the texts name it in each browser the tests run: Playwright's Chrome says it runs on Windows, its
 * Safari on the Mac, and either may run on Linux elsewhere.
 */
const DEVICE = '(?:ce Mac|ce PC|cet ordinateur)';

/** The pane's header once its drawing is kept, whatever the system says the computer is. */
export const SAVED_TEXT = new RegExp(`^Enregistré sur ${DEVICE}$`, 'u');

/** The toast once the shared window is closed. */
export const SHARE_STOPPED_TEXT = new RegExp(`^La fenêtre de ${DEVICE} n’est plus capturée\\.$`, 'u');

/** The apps' backup band on a computer that keeps nothing. */
export const KEEPS_NOTHING_TEXT = new RegExp(`^Aucun tableau ni fiche sur ${DEVICE} pour l’instant\\.$`, 'u');

/** The apps' backup band, once it keeps two boards and one worksheet. */
export const KEEPS_TWO_BOARDS_AND_A_WORKSHEET_TEXT = new RegExp(`^Sur ${DEVICE} : 2 tableaux et 1 fiche\\. `, 'u');

/** The service worker controls the page: what it precached answers with no network. */
export const controlBySw = async (page: Page): Promise<void> => {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
};
